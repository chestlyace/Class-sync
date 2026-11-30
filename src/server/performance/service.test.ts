import { PGlite } from '@electric-sql/pglite'
import { eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import path from 'node:path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { setNowForTests } from '@/server/core/clock'
import type { Ctx } from '@/server/core/context'
import type { Db } from '@/server/db'
import * as schema from '@/server/db/schema'
import {
  assignment,
  attendanceCheckIn,
  attendanceOverride,
  attendanceSession,
  attendanceWindow,
  class_,
  classLecturer,
  classStudent,
  course,
  courseCaSettings,
  courseRosterAdjustment,
  courseTest,
  participationEvent,
  school,
  submission,
  user,
} from '@/server/db/schema'
import { createClass, joinClassAsLecturer, joinClassAsStudent, removeStudentFromClass } from '@/server/classes/service'
import { createCourse, setRosterAdjustment } from '@/server/courses/service'
import { createSchool } from '@/server/schools/service'
import { closeWindow, createSession, openWindow } from '@/server/attendance/sessions'
import {
  createAssignment,
  gradeSubmission,
  publishAssignment,
  releaseGrades,
  type AssignmentInput,
} from '@/server/assignments/lecturer'
import { setAfterResponseForTests } from '@/server/lib/after-response'
import { createTest, setTestCa } from '@/server/tests/authoring'
import { loadStoredQuestions } from '@/server/tests/queries'
import { releaseResults } from '@/server/tests/results'
import { ANSWER_GRACE_MS, type QuestionInput } from '@/server/tests/rules'
import { endTestForEveryone, startTest } from '@/server/tests/run'
import { ctxFor, makeUser } from '@/test/factories'
import { joinTest, putAnswer } from '@/test/marking-fixture'
import { DEFAULT_SETTINGS } from './rules'
import { getCaSettings } from './inputs'
import { getCourseCa, getMyCa, type StudentCa } from './service'
import { updateCaSettings } from './settings'

vi.mock('@/server/push/send', () => ({
  sendPush: vi.fn(async () => ({ sent: 0, skipped: 0, failed: 0, removed: 0 })),
  queuePush: vi.fn(async () => {}),
}))

const MIN = 60_000
const DAY = 24 * 60 * MIN

// Every statement the services send goes through this logger, so a test can count them.
let queryCount = 0

/** As `createTestDb`, with a query-counting logger. */
async function createCountingTestDb(): Promise<Db> {
  const client = new PGlite()
  const db = drizzle(client, {
    schema,
    logger: {
      logQuery: () => {
        queryCount++
      },
    },
  })
  await migrate(db, { migrationsFolder: path.resolve(process.cwd(), 'drizzle') })
  return db as unknown as Db
}

const paragraph = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text, styles: {} }], children: [] })

describe('CA service', () => {
  let db: Db
  let clock: Date

  function setClock(at: Date) {
    clock = at
    setNowForTests(() => clock)
  }
  function advance(ms: number) {
    setClock(new Date(clock.getTime() + ms))
  }

  beforeAll(async () => {
    db = await createCountingTestDb()
  })
  beforeEach(() => {
    // Publishing schedules notification emails: drop them.
    setAfterResponseForTests(() => {})
    vi.stubEnv('BETTER_AUTH_URL', 'https://clasync.test')
  })
  afterEach(async () => {
    setNowForTests(null)
    setAfterResponseForTests(null)
    vi.unstubAllEnvs()
    await db.delete(participationEvent)
    await db.delete(courseCaSettings)
    await db.delete(courseTest)
    await db.delete(submission)
    await db.delete(assignment)
    await db.delete(attendanceOverride)
    await db.delete(attendanceCheckIn)
    await db.delete(attendanceWindow)
    await db.delete(attendanceSession)
    await db.delete(courseRosterAdjustment)
    await db.delete(course)
    await db.delete(classStudent)
    await db.delete(classLecturer)
    await db.delete(class_)
    await db.delete(school)
    await db.delete(user)
  })

  async function lecturerCtx(name: string) {
    return ctxFor(db, await makeUser(db, { role: 'lecturer', name }))
  }
  async function studentCtx(name: string) {
    return ctxFor(db, await makeUser(db, { role: 'student', name }))
  }

  /** A course with Alice and Bob on its roster and a colleague sharing the class. */
  async function setup() {
    setClock(new Date(Date.now() + MIN))
    const lecturer = await lecturerCtx('Dr Owner')
    const sch = await createSchool(lecturer, { name: 'University of Buea', town: 'Buea' })
    const cls = await createClass(lecturer, { schoolId: sch.id, name: 'CS L3', academicYear: '2026/27' })
    const colleague = await lecturerCtx('Dr Colleague')
    await joinClassAsLecturer(colleague, cls.lecturerCode!)
    const algo = await createCourse(lecturer, { classId: cls.id, title: 'Algorithms', semester: 1 })
    const alice = await studentCtx('Alice')
    const bob = await studentCtx('Bob')
    await joinClassAsStudent(alice, cls.studentCode!, 'UB1')
    await joinClassAsStudent(bob, cls.studentCode!, 'UB2')
    return { lecturer, colleague, sch, cls, algo, alice, bob }
  }

  async function addStudent(cls: { studentCode?: string | null }, name: string, matricule: string) {
    const s = await studentCtx(name)
    await joinClassAsStudent(s, cls.studentCode!, matricule)
    return s
  }

  async function checkIn(windowId: string, studentId: string) {
    await db.insert(attendanceCheckIn).values({ windowId, studentId })
  }

  /** A session with both windows opened and closed; each listed student checks in to the given windows. */
  async function heldSession(lecturer: Ctx, courseId: string, checks: [Ctx, 'both' | 'start' | 'none'][] = []) {
    const session = await createSession(lecturer, courseId, { requireOnCampus: false })
    const start = await openWindow(lecturer, session.id, 'start')
    for (const [who, what] of checks) if (what !== 'none') await checkIn(start.windowId, who.user.id)
    await closeWindow(lecturer, start.windowId)
    const end = await openWindow(lecturer, session.id, 'end')
    for (const [who, what] of checks) if (what === 'both') await checkIn(end.windowId, who.user.id)
    await closeWindow(lecturer, end.windowId)
    advance(MIN)
    return session
  }

  function assignmentInput(over: Partial<AssignmentInput> = {}): AssignmentInput {
    return {
      title: 'Sorting lab',
      instructions: [paragraph('Implement merge sort.')],
      dueAt: new Date(clock.getTime() + DAY),
      maxMark: 20,
      weight: 1,
      submissionMode: 'both',
      latePolicy: 'accept',
      attachmentIds: [],
      ...over,
    }
  }

  async function publishedAssignment(lecturer: Ctx, courseId: string, over: Partial<AssignmentInput> = {}) {
    const a = await createAssignment(lecturer, courseId, assignmentInput(over))
    await publishAssignment(lecturer, a.id)
    return a
  }

  /** A hand-in, graded when a mark is given. */
  async function handIn(
    lecturer: Ctx,
    student: Ctx,
    assignmentId: string,
    mark?: number,
  ): Promise<{ id: string; submittedAt: Date }> {
    const submittedAt = new Date(clock.getTime())
    const [row] = await db
      .insert(submission)
      .values({ assignmentId, studentId: student.user.id, submittedAt })
      .returning({ id: submission.id })
    if (mark !== undefined) {
      await gradeSubmission(lecturer, row.id, { mark, feedback: null, expectedSubmittedAt: submittedAt })
    }
    return { id: row.id, submittedAt }
  }

  async function tap(lecturer: Ctx, courseId: string, student: Ctx, delta: 1 | -1, times = 1) {
    for (let i = 0; i < times; i++) {
      await db.insert(participationEvent).values({ courseId, studentId: student.user.id, delta, createdBy: lecturer.user.id })
    }
  }

  /**
   * A test written in the editor and started now: an MCQ worth 2 and, unless MCQ-only, a short
   * answer worth 2. `weight` is the editor's "Weight in CA" (left out: the default).
   */
  async function givenTest(
    lecturer: Ctx,
    courseId: string,
    opts: { weight?: number; mcqOnly?: boolean; title?: string; countsInCa?: boolean; caGroupId?: string } = {},
  ) {
    const questions: QuestionInput[] = [
      {
        kind: 'mcq',
        prompt: 'Which sort is stable?',
        mark: null,
        options: [
          { text: 'Merge sort', correct: true },
          { text: 'Heap sort', correct: false },
        ],
      },
    ]
    if (!opts.mcqOnly) questions.push({ kind: 'short', prompt: 'Why?', mark: null, guide: 'Equal keys keep their order.' })
    const created = await createTest(lecturer, courseId, {
      title: opts.title ?? 'CA 1',
      durationMinutes: 30,
      defaultMark: 2,
      shuffle: false,
      maxExits: 3,
      maxAbsenceSeconds: 10,
      questions,
      ...(opts.weight === undefined ? {} : { weight: opts.weight }),
      ...(opts.countsInCa === undefined ? {} : { countsInCa: opts.countsInCa }),
      ...(opts.caGroupId === undefined ? {} : { caGroupId: opts.caGroupId }),
    })
    await startTest(lecturer, created.id)
    const [mcq, short] = await loadStoredQuestions(db, created.id)
    const right = mcq.options.find((o) => o.isCorrect)!.id
    const wrong = mcq.options.find((o) => !o.isCorrect)!.id
    return { id: created.id, mcq, short, right, wrong }
  }

  type GivenTest = Awaited<ReturnType<typeof givenTest>>

  /** A student sits the test: the MCQ right or wrong, and the short answer (with a confirmed mark). */
  async function sit(test: GivenTest, student: Ctx, answers: { mcq: 'right' | 'wrong'; short?: { text: string; mark?: number } }) {
    const attempt = await joinTest(db, test.id, student, clock)
    await putAnswer(db, attempt.id, test.mcq.id, { optionId: answers.mcq === 'right' ? test.right : test.wrong }, clock)
    if (answers.short && test.short) await putAnswer(db, attempt.id, test.short.id, answers.short, clock)
    return attempt
  }

  /** Ends the test now and waits until answers are final. */
  async function finish(lecturer: Ctx, test: GivenTest) {
    await endTestForEveryone(lecturer, test.id)
    advance(ANSWER_GRACE_MS + MIN)
  }

  /** 5 attendance, 10 assignments, 5 participation, 10 tests. */
  async function withTestPoints(lecturer: Ctx, courseId: string, testsBestOf: number | null = null) {
    await updateCaSettings(lecturer, courseId, { ...DEFAULT_SETTINGS, assignmentPoints: 10, testPoints: 10, testsBestOf })
  }

  const rowOf = (rows: StudentCa[], who: Ctx) => rows.find((r) => r.studentId === who.user.id)!
  const component = (row: Pick<StudentCa, 'result'>, key: string) => row.result.components.find((c) => c.key === key)

  it('a fresh course: default settings, every component not started, final 0 / 30, nobody slipping', async () => {
    const { lecturer, algo, alice, bob } = await setup()

    expect(await getCaSettings(db, algo.id)).toEqual(DEFAULT_SETTINGS)
    const { settings, rows } = await getCourseCa(lecturer, algo.id)
    expect(settings).toEqual(DEFAULT_SETTINGS)
    expect(rows.map((r) => r.studentId)).toEqual([alice.user.id, bob.user.id])
    for (const row of rows) {
      expect(row.result).toEqual({
        components: [
          { key: 'attendance', id: 'attendance', points: 5, ratio: null, score: null, status: 'not_started' },
          { key: 'assignments', id: 'assignments', points: 20, ratio: null, score: null, status: 'not_started' },
          { key: 'participation', id: 'participation', points: 5, ratio: null, score: null, status: 'not_started' },
        ],
        soFar: 0,
        soFarOutOf: 0,
        final: 0,
        total: 30,
        scaled: false,
        notAssessed: false,
      })
      expect(row).toMatchObject({ attendanceRatio: null, countedSessions: 0, missingWork: 0, slipping: false, rank: 1 })
    }
    expect(rowOf(rows, alice)).toMatchObject({ name: 'Alice', matricule: 'UB1' })

    const mine = await getMyCa(alice, algo.id)
    expect(mine).toEqual({ settings: DEFAULT_SETTINGS, result: rows[0].result, missingWork: 0, tests: [] })
  })

  it("a late joiner's sessions from before they joined (not_enrolled) don't count", async () => {
    const { lecturer, algo, alice, cls } = await setup()
    const dave = await addStudent(cls, 'Dave', 'UB4')

    const first = await heldSession(lecturer, algo.id, [[alice, 'both']])
    const second = await heldSession(lecturer, algo.id, [[alice, 'both']])
    // Dave joined after the first two sessions, then attended the third.
    await db
      .update(classStudent)
      .set({ joinedAt: new Date(second.createdAt.getTime() + MIN / 2) })
      .where(eq(classStudent.userId, dave.user.id))
    await heldSession(lecturer, algo.id, [[alice, 'both'], [dave, 'both']])
    expect(first.createdAt.getTime()).toBeLessThan(second.createdAt.getTime())

    const { rows } = await getCourseCa(lecturer, algo.id)
    expect(rowOf(rows, dave)).toMatchObject({ countedSessions: 1, attendanceRatio: 1 })
    expect(component(rowOf(rows, dave), 'attendance')).toEqual({
      key: 'attendance',
      id: 'attendance',
      points: 5,
      ratio: 1,
      score: 5,
      status: 'scored',
    })
    expect(rowOf(rows, alice)).toMatchObject({ countedSessions: 3, attendanceRatio: 1 })
    expect((await getMyCa(dave, algo.id)).result.final).toBe(5)
  })

  it('only released grades count; no hand-in on a released assignment is 0 and missing work, as is one past due', async () => {
    const { lecturer, algo, alice, bob } = await setup()

    // Released, weight 1 / 20: Alice 15, Bob 10.
    const marked = await publishedAssignment(lecturer, algo.id, { title: 'Marked', maxMark: 20, weight: 1 })
    await handIn(lecturer, alice, marked.id, 15)
    await handIn(lecturer, bob, marked.id, 10)
    await releaseGrades(lecturer, marked.id)

    // Not released yet: Alice's 8 / 10 doesn't count.
    const pending = await publishedAssignment(lecturer, algo.id, { title: 'Pending', maxMark: 10, weight: 2 })
    await handIn(lecturer, alice, pending.id, 8)
    await handIn(lecturer, bob, pending.id)

    // Released: Alice never handed in (0, missing); Bob's hand-in was never graded (pending).
    const skipped = await publishedAssignment(lecturer, algo.id, { title: 'Skipped', weight: 1 })
    const bobsSkipped = await handIn(lecturer, bob, skipped.id)
    await releaseGrades(lecturer, skipped.id)

    // Published, unreleased, about to pass its deadline: Bob handed in, Alice didn't.
    const overdue = await publishedAssignment(lecturer, algo.id, { title: 'Overdue', weight: 1 })
    await handIn(lecturer, bob, overdue.id)

    // A draft past due never counts.
    await createAssignment(lecturer, algo.id, assignmentInput({ title: 'Draft' }))

    // Before the deadlines nothing unreleased is missing.
    let rows = (await getCourseCa(lecturer, algo.id)).rows
    expect(rowOf(rows, alice).missingWork).toBe(1)
    expect(rowOf(rows, bob).missingWork).toBe(0)

    advance(2 * DAY) // every deadline has passed; "Skipped" is both released and past due: counted once
    rows = (await getCourseCa(lecturer, algo.id)).rows

    // Alice: (15/20 + 0) / 2 = 0.375 → 7.5 of 20.
    expect(component(rowOf(rows, alice), 'assignments')).toEqual({
      key: 'assignments',
      id: 'assignments',
      points: 20,
      ratio: 0.375,
      score: 7.5,
      status: 'scored',
    })
    expect(rowOf(rows, alice).missingWork).toBe(2) // Skipped + Overdue
    // Bob: the ungraded hand-in is left out → 10/20 = 0.5 → 10 of 20, and nothing is missing.
    expect(component(rowOf(rows, bob), 'assignments')).toMatchObject({ ratio: 0.5, score: 10 })
    expect(rowOf(rows, bob).missingWork).toBe(0)

    const mine = await getMyCa(alice, algo.id)
    expect(mine.missingWork).toBe(2)
    expect(mine.result).toEqual(rowOf(rows, alice).result)

    // Once graded, Bob's hand-in counts: (10/20 + 4/20) / 2 = 0.35 → 7 of 20.
    await gradeSubmission(lecturer, bobsSkipped.id, { mark: 4, feedback: null, expectedSubmittedAt: bobsSkipped.submittedAt })
    rows = (await getCourseCa(lecturer, algo.id)).rows
    expect(component(rowOf(rows, bob), 'assignments')).toMatchObject({ ratio: 0.35, score: 7 })
    expect(rowOf(rows, bob).missingWork).toBe(0)
  })

  it("assignments due before a student joined don't count against them, while a classmate's do", async () => {
    const { lecturer, algo, alice, cls } = await setup()
    const dave = await addStudent(cls, 'Dave', 'UB4')

    // Due before Dave joined: one released (Alice 10/20), one unreleased past due (nobody handed in).
    const early = await publishedAssignment(lecturer, algo.id, { title: 'Early' })
    await handIn(lecturer, alice, early.id, 10)
    await releaseGrades(lecturer, early.id)
    const earlyUnreleased = await publishedAssignment(lecturer, algo.id, { title: 'Early unreleased' })
    advance(2 * DAY)
    await db
      .update(classStudent)
      .set({ joinedAt: new Date(earlyUnreleased.dueAt.getTime() + MIN) })
      .where(eq(classStudent.userId, dave.user.id))

    let rows = (await getCourseCa(lecturer, algo.id)).rows
    // Assignments have started for the class, but nothing counts for Dave: not applicable, so his
    // other parts are scaled up to 30 (here they haven't started, so 0).
    expect(component(rowOf(rows, dave), 'assignments')).toMatchObject({
      ratio: null,
      score: null,
      status: 'not_applicable',
    })
    expect(rowOf(rows, dave).result).toMatchObject({ final: 0, scaled: true, notAssessed: false })
    expect(rowOf(rows, dave).missingWork).toBe(0)
    expect(component(rowOf(rows, alice), 'assignments')).toMatchObject({ ratio: 0.5, score: 10 })
    expect(rowOf(rows, alice).missingWork).toBe(1) // Early unreleased
    expect((await getMyCa(dave, algo.id)).missingWork).toBe(0)

    // Due after Dave joined, released, nobody handed in: counts for both.
    const later = await publishedAssignment(lecturer, algo.id, { title: 'Later' })
    await releaseGrades(lecturer, later.id)
    rows = (await getCourseCa(lecturer, algo.id)).rows
    expect(component(rowOf(rows, dave), 'assignments')).toMatchObject({ ratio: 0, score: 0, status: 'scored' })
    expect(rowOf(rows, dave).result.scaled).toBe(false)
    expect(rowOf(rows, dave).missingWork).toBe(1)
    expect(component(rowOf(rows, alice), 'assignments')).toMatchObject({ ratio: 0.25, score: 5 })
    expect(rowOf(rows, alice).missingWork).toBe(2)
  })

  it('graded work on an assignment due before a student joined counts; missing or pending work there does not', async () => {
    const { lecturer, algo, cls } = await setup()
    const erin = await addStudent(cls, 'Erin', 'UB5')
    const frank = await addStudent(cls, 'Frank', 'UB6')

    // Both due before Erin and Frank joined. Erin handed in both: one graded, one never graded.
    const early = await publishedAssignment(lecturer, algo.id, { title: 'Early', maxMark: 20, weight: 1 })
    await handIn(lecturer, erin, early.id, 16)
    await releaseGrades(lecturer, early.id)
    const ungraded = await publishedAssignment(lecturer, algo.id, { title: 'Ungraded', maxMark: 20, weight: 1 })
    await handIn(lecturer, erin, ungraded.id)
    await releaseGrades(lecturer, ungraded.id)
    advance(2 * DAY)
    for (const late of [erin, frank]) {
      await db
        .update(classStudent)
        .set({ joinedAt: new Date(ungraded.dueAt.getTime() + MIN) })
        .where(eq(classStudent.userId, late.user.id))
    }

    const { rows } = await getCourseCa(lecturer, algo.id)
    // Erin: only the graded hand-in counts → 16/20 = 0.8 → 16 of 20; nothing missing.
    expect(component(rowOf(rows, erin), 'assignments')).toMatchObject({ ratio: 0.8, score: 16 })
    expect(rowOf(rows, erin).missingWork).toBe(0)
    expect(rowOf(rows, erin).result.scaled).toBe(false)
    // Frank handed in nothing: not applicable to him (started for the class), nothing missing.
    expect(component(rowOf(rows, frank), 'assignments')).toMatchObject({
      ratio: null,
      score: null,
      status: 'not_applicable',
    })
    expect(rowOf(rows, frank).result.scaled).toBe(true)
    expect(rowOf(rows, frank).missingWork).toBe(0)
    expect((await getMyCa(frank, algo.id)).result).toEqual(rowOf(rows, frank).result)
    expect((await getMyCa(erin, algo.id)).result).toEqual(rowOf(rows, erin).result)
  })

  it('a student excluded from the course or removed from the class is left out and refused', async () => {
    const { lecturer, algo, alice, bob, cls } = await setup()
    const carol = await addStudent(cls, 'Carol', 'UB3')
    await heldSession(lecturer, algo.id, [[alice, 'both'], [bob, 'both'], [carol, 'both']])
    await tap(lecturer, algo.id, bob, 1)

    await setRosterAdjustment(lecturer, algo.id, bob.user.id, 'exclude')
    await removeStudentFromClass(lecturer, cls.id, carol.user.id)

    const { rows } = await getCourseCa(lecturer, algo.id)
    expect(rows.map((r) => r.studentId)).toEqual([alice.user.id])
    await expect(getMyCa(bob, algo.id)).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(getMyCa(carol, algo.id)).rejects.toMatchObject({ code: 'FORBIDDEN' })
    expect((await getMyCa(alice, algo.id)).result.final).toBeGreaterThan(0)
  })

  it('applies the participation net (floored at 0) against the course target and the stored settings', async () => {
    const { lecturer, algo, alice, bob, cls } = await setup()
    const carol = await addStudent(cls, 'Carol', 'UB3')
    const custom = {
      total: 20,
      attendancePoints: 5,
      assignmentPoints: 10,
      participationPoints: 5,
      testPoints: 0,
      participationTarget: 4,
      testsBestOf: null,
    }
    await db.insert(courseCaSettings).values({ courseId: algo.id, ...custom, updatedBy: lecturer.user.id })

    await tap(lecturer, algo.id, alice, 1, 3)
    await tap(lecturer, algo.id, bob, 1)
    await tap(lecturer, algo.id, bob, -1, 2)

    expect(await getCaSettings(db, algo.id)).toEqual({ ...custom, groups: [] })
    const { settings, rows } = await getCourseCa(lecturer, algo.id)
    expect(settings).toEqual({ ...custom, groups: [] })
    // Alice: net 3 of 4 → 0.75 → 3.75 of 5.
    expect(component(rowOf(rows, alice), 'participation')).toEqual({
      key: 'participation',
      id: 'participation',
      points: 5,
      ratio: 0.75,
      score: 3.75,
      status: 'scored',
    })
    // Bob: net −1 → 0. Carol: no taps, but the class has participation → started at 0.
    expect(component(rowOf(rows, bob), 'participation')).toMatchObject({ ratio: 0, score: 0 })
    expect(component(rowOf(rows, carol), 'participation')).toMatchObject({ ratio: 0, score: 0 })
    expect(rowOf(rows, alice).result).toMatchObject({ soFar: 3.75, soFarOutOf: 5, final: 3.75, total: 20 })

    // More taps than the target cap at 1.
    await tap(lecturer, algo.id, alice, 1, 5)
    expect(component(await getMyCa(alice, algo.id), 'participation')).toMatchObject({ ratio: 1, score: 5 })
  })

  it('ranks by final (ties share a rank, then by name) and flags slipping at the boundaries', async () => {
    const { lecturer, algo, alice, bob, cls } = await setup()
    const carol = await addStudent(cls, 'Carol', 'UB3')
    const dave = await addStudent(cls, 'Dave', 'UB4')
    const erin = await addStudent(cls, 'Erin', 'UB5')

    await heldSession(lecturer, algo.id, [[alice, 'both'], [bob, 'both'], [carol, 'both']])
    const second = await heldSession(lecturer, algo.id, [[alice, 'both'], [bob, 'both'], [carol, 'both']])
    // Dave and Erin joined after the first two sessions.
    await db
      .update(classStudent)
      .set({ joinedAt: new Date(second.createdAt.getTime() + MIN / 2) })
      .where(eq(classStudent.userId, dave.user.id))
    await db
      .update(classStudent)
      .set({ joinedAt: new Date(second.createdAt.getTime() + MIN / 2) })
      .where(eq(classStudent.userId, erin.user.id))
    await heldSession(lecturer, algo.id, [[alice, 'both'], [bob, 'both'], [dave, 'both'], [erin, 'start']])
    await heldSession(lecturer, algo.id, [[alice, 'both']])
    // Attendance is a quarter of the total: enough for the CA-so-far rule to apply.
    await db.insert(courseCaSettings).values({
      courseId: algo.id,
      total: 20,
      attendancePoints: 5,
      assignmentPoints: 10,
      participationPoints: 5,
      testPoints: 0,
      participationTarget: 5,
      updatedBy: lecturer.user.id,
    })

    let { rows } = await getCourseCa(lecturer, algo.id)
    const summary = rows.map((r) => [r.name, r.rank, r.attendanceRatio, r.countedSessions, r.result.final, r.slipping])
    expect(summary).toEqual([
      // 4 / 4 present.
      ['Alice', 1, 1, 4, 5, false],
      // 3 / 4 = 0.75: exactly at the attendance threshold → not slipping.
      ['Bob', 2, 0.75, 4, 3.75, false],
      // 2 / 4 = 0.5 with 4 sessions → slipping (CA so far exactly 50 % is not below it).
      ['Carol', 3, 0.5, 4, 2.5, true],
      // 1 / 2 = 0.5 but only 2 sessions, CA so far exactly 50 % → not slipping. Ties Carol's rank.
      ['Dave', 3, 0.5, 2, 2.5, false],
      // 0.5 / 2 = 0.25: CA so far below 50 % → slipping even with 2 sessions.
      ['Erin', 5, 0.25, 2, 1.25, true],
    ])

    // With the default total of 30, attendance (5) is under a quarter of it: too early to flag
    // Erin on her CA so far. Carol is still flagged on attendance.
    await db.delete(courseCaSettings)
    rows = (await getCourseCa(lecturer, algo.id)).rows
    expect(rows.filter((r) => r.slipping).map((r) => r.name)).toEqual(['Carol'])
  })

  it('a student whose only released work is waiting for a grade has assignments not applicable, and is scaled', async () => {
    const { lecturer, algo, alice, bob } = await setup()
    await heldSession(lecturer, algo.id, [[alice, 'both'], [bob, 'both']])
    const a = await publishedAssignment(lecturer, algo.id, { maxMark: 20 })
    await handIn(lecturer, alice, a.id, 10)
    await handIn(lecturer, bob, a.id) // not graded yet
    await releaseGrades(lecturer, a.id)

    const { rows } = await getCourseCa(lecturer, algo.id)
    // Alice: attendance 5 + assignments 10 = 15; participation hasn't started (0).
    expect(rowOf(rows, alice).result).toMatchObject({ final: 15, scaled: false })
    // Bob: attendance 5 of the 10 points that apply to him, scaled to 30 → 15.
    expect(component(rowOf(rows, bob), 'assignments')).toMatchObject({ score: null, status: 'not_applicable' })
    expect(component(rowOf(rows, bob), 'participation')).toMatchObject({ score: null, status: 'not_started' })
    expect(rowOf(rows, bob).result).toMatchObject({ soFar: 5, soFarOutOf: 5, final: 15, scaled: true })
    expect(rowOf(rows, bob).missingWork).toBe(0)
    expect((await getMyCa(bob, algo.id)).result).toEqual(rowOf(rows, bob).result)
  })

  it('a late joiner with no session since joining has attendance not applicable, and is scaled', async () => {
    const { lecturer, algo, alice, bob, cls } = await setup()
    const dave = await addStudent(cls, 'Dave', 'UB4')
    const held = await heldSession(lecturer, algo.id, [[alice, 'both'], [bob, 'start']])
    await db
      .update(classStudent)
      .set({ joinedAt: new Date(held.createdAt.getTime() + MIN / 2) })
      .where(eq(classStudent.userId, dave.user.id))
    await tap(lecturer, algo.id, dave, 1, 4)

    const { rows } = await getCourseCa(lecturer, algo.id)
    expect(component(rowOf(rows, dave), 'attendance')).toMatchObject({ score: null, status: 'not_applicable' })
    // Participation 4 of 5 → 4; assignments not started (0); scaled by 30 / 25 → 4.8.
    expect(rowOf(rows, dave).result).toMatchObject({ soFar: 4, soFarOutOf: 5, final: 4.8, scaled: true })
    // Bob is not affected: half present → 2.5, participation 0.
    expect(rowOf(rows, bob).result).toMatchObject({ final: 2.5, scaled: false })
    // Dave's own view sees the class's started parts too.
    expect((await getMyCa(dave, algo.id)).result).toEqual(rowOf(rows, dave).result)
  })

  it("taps on students no longer on the roster don't start participation for the class", async () => {
    const { lecturer, algo, alice, bob, cls } = await setup()
    const carol = await addStudent(cls, 'Carol', 'UB3')
    await tap(lecturer, algo.id, bob, 1, 2)
    await tap(lecturer, algo.id, carol, 1)
    await setRosterAdjustment(lecturer, algo.id, bob.user.id, 'exclude')
    await removeStudentFromClass(lecturer, cls.id, carol.user.id)

    const { rows } = await getCourseCa(lecturer, algo.id)
    expect(component(rowOf(rows, alice), 'participation')).toMatchObject({ score: null, status: 'not_started' })
    expect(component(await getMyCa(alice, algo.id), 'participation')).toMatchObject({ status: 'not_started' })

    // A tap on a student still on the roster starts it for everyone.
    await tap(lecturer, algo.id, alice, 1)
    const after = (await getCourseCa(lecturer, algo.id)).rows
    expect(component(rowOf(after, alice), 'participation')).toMatchObject({ score: 1, status: 'scored' })
  })

  it('an unreleased test with short answers does not count; after release it does', async () => {
    const { lecturer, algo, alice, bob } = await setup()
    await withTestPoints(lecturer, algo.id)
    const test = await givenTest(lecturer, algo.id)
    // Alice: MCQ right (2) + short answer marked 1 = 3 / 4. Bob: MCQ wrong, short answer blank = 0 / 4.
    await sit(test, alice, { mcq: 'right', short: { text: 'Equal keys stay in order', mark: 1 } })
    await sit(test, bob, { mcq: 'wrong', short: { text: '  ' } })
    await finish(lecturer, test)

    let rows = (await getCourseCa(lecturer, algo.id)).rows
    for (const who of [alice, bob]) {
      expect(component(rowOf(rows, who), 'tests')).toEqual({ key: 'tests', id: 'tests', points: 10, ratio: null, score: null, status: 'not_started' })
    }
    expect(component(await getMyCa(alice, algo.id), 'tests')).toMatchObject({ status: 'not_started' })

    await releaseResults(lecturer, test.id)
    rows = (await getCourseCa(lecturer, algo.id)).rows
    expect(component(rowOf(rows, alice), 'tests')).toEqual({ key: 'tests', id: 'tests', points: 10, ratio: 0.75, score: 7.5, status: 'scored' })
    expect(component(rowOf(rows, bob), 'tests')).toMatchObject({ ratio: 0, score: 0, status: 'scored' })
    expect(rowOf(rows, alice).result.final).toBe(7.5)
    expect((await getMyCa(alice, algo.id)).result).toEqual(rowOf(rows, alice).result)
  })

  it('an MCQ-only test counts once it has ended and its answers are final', async () => {
    const { lecturer, algo, alice } = await setup()
    await withTestPoints(lecturer, algo.id)
    const test = await givenTest(lecturer, algo.id, { mcqOnly: true })
    await sit(test, alice, { mcq: 'right' })

    // Running: not counted.
    expect(component(rowOf((await getCourseCa(lecturer, algo.id)).rows, alice), 'tests')).toMatchObject({ status: 'not_started' })
    // Ended, but an answer could still arrive in the grace: not counted yet.
    await endTestForEveryone(lecturer, test.id)
    advance(ANSWER_GRACE_MS - 1000)
    expect(component(rowOf((await getCourseCa(lecturer, algo.id)).rows, alice), 'tests')).toMatchObject({ status: 'not_started' })
    // Answers final: counted, with no release needed.
    advance(1000)
    expect(component(rowOf((await getCourseCa(lecturer, algo.id)).rows, alice), 'tests')).toMatchObject({
      ratio: 1,
      score: 10,
      status: 'scored',
    })
  })

  it('a student who never joined a released test scores 0 on it (best 2 of 3 with one released)', async () => {
    const { lecturer, algo, alice, bob } = await setup()
    await withTestPoints(lecturer, algo.id, 2)
    const test = await givenTest(lecturer, algo.id, { mcqOnly: true })
    await sit(test, alice, { mcq: 'right' })
    await finish(lecturer, test)

    const { rows } = await getCourseCa(lecturer, algo.id)
    expect(component(rowOf(rows, alice), 'tests')).toMatchObject({ ratio: 1, score: 10, status: 'scored' })
    // Bob never joined: 0, not "doesn't apply", so nothing is scaled.
    expect(component(rowOf(rows, bob), 'tests')).toEqual({ key: 'tests', id: 'tests', points: 10, ratio: 0, score: 0, status: 'scored' })
    expect(rowOf(rows, bob).result).toMatchObject({ final: 0, scaled: false })
  })

  it('test weight from the editor is used, and best N keeps the highest ratios', async () => {
    const { lecturer, algo, alice } = await setup()
    await withTestPoints(lecturer, algo.id)
    // Weight 3: Alice right (1). Weight 1: Alice wrong (0). Default weight 1: Alice right (1).
    const heavy = await givenTest(lecturer, algo.id, { mcqOnly: true, weight: 3, title: 'Heavy' })
    await sit(heavy, alice, { mcq: 'right' })
    await finish(lecturer, heavy)
    const light = await givenTest(lecturer, algo.id, { mcqOnly: true, weight: 1, title: 'Light' })
    await sit(light, alice, { mcq: 'wrong' })
    await finish(lecturer, light)
    const plain = await givenTest(lecturer, algo.id, { mcqOnly: true, title: 'Plain' })
    await sit(plain, alice, { mcq: 'right' })
    await finish(lecturer, plain)

    // All three: (3 + 0 + 1) / 5 = 0.8 → 8.
    expect(component(rowOf((await getCourseCa(lecturer, algo.id)).rows, alice), 'tests')).toMatchObject({ ratio: 0.8, score: 8 })
    // Best 2: the two right ones → 1 → 10.
    await withTestPoints(lecturer, algo.id, 2)
    expect(component(rowOf((await getCourseCa(lecturer, algo.id)).rows, alice), 'tests')).toMatchObject({ ratio: 1, score: 10 })
  })

  it("a test that ended before a student joined doesn't count for them, unless they took it", async () => {
    const { lecturer, algo, alice, cls } = await setup()
    await withTestPoints(lecturer, algo.id)
    const dave = await addStudent(cls, 'Dave', 'UB4')
    const erin = await addStudent(cls, 'Erin', 'UB5')
    const test = await givenTest(lecturer, algo.id, { mcqOnly: true })
    await sit(test, alice, { mcq: 'right' })
    await sit(test, erin, { mcq: 'right' })
    await finish(lecturer, test)
    for (const late of [dave, erin]) {
      await db.update(classStudent).set({ joinedAt: clock }).where(eq(classStudent.userId, late.user.id))
    }

    const { rows } = await getCourseCa(lecturer, algo.id)
    // Dave: tests have started for the class but none counts for him: not applicable, scaled.
    expect(component(rowOf(rows, dave), 'tests')).toMatchObject({ ratio: null, score: null, status: 'not_applicable' })
    expect(rowOf(rows, dave).result.scaled).toBe(true)
    // Erin took it before her recorded start: it counts.
    expect(component(rowOf(rows, erin), 'tests')).toMatchObject({ ratio: 1, score: 10, status: 'scored' })
    expect(component(rowOf(rows, alice), 'tests')).toMatchObject({ ratio: 1, score: 10, status: 'scored' })
    expect((await getMyCa(dave, algo.id)).result).toEqual(rowOf(rows, dave).result)
  })

  it('getCourseCa is the owner only: a colleague, a student or a nonexistent course get FORBIDDEN', async () => {
    const { lecturer, colleague, algo, alice } = await setup()
    await expect(getCourseCa(colleague, algo.id)).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(getCourseCa(alice, algo.id)).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(getCourseCa(lecturer, 'no-such-course')).rejects.toMatchObject({ code: 'FORBIDDEN' })
  })

  it("getMyCa returns only the caller's numbers and refuses lecturers and students off the roster", async () => {
    const { lecturer, colleague, algo, alice, bob, sch } = await setup()
    await heldSession(lecturer, algo.id, [[alice, 'both'], [bob, 'none']])
    await tap(lecturer, algo.id, bob, 1, 5)

    const { rows } = await getCourseCa(lecturer, algo.id)
    const mine = await getMyCa(alice, algo.id)
    expect(Object.keys(mine).sort()).toEqual(['missingWork', 'result', 'settings', 'tests'])
    expect(mine.result).toEqual(rowOf(rows, alice).result)
    expect(mine.result).not.toEqual(rowOf(rows, bob).result)
    expect((await getMyCa(bob, algo.id)).result).toEqual(rowOf(rows, bob).result)

    // A student of another class at the same school, never included.
    const otherClass = await createClass(lecturer, { schoolId: sch.id, name: 'CS L2', academicYear: '2026/27' })
    const outsider = await addStudent(otherClass, 'Olga', 'UB9')
    await expect(getMyCa(outsider, algo.id)).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(getMyCa(lecturer, algo.id)).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(getMyCa(colleague, algo.id)).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(getMyCa(alice, 'no-such-course')).rejects.toMatchObject({ code: 'FORBIDDEN' })
  })

  it('loads a whole course with a fixed number of queries, however many students it has', async () => {
    const { lecturer, algo, alice, bob, cls } = await setup()
    const others = [
      await addStudent(cls, 'Carol', 'UB3'),
      await addStudent(cls, 'Dave', 'UB4'),
      await addStudent(cls, 'Erin', 'UB5'),
    ]
    await heldSession(lecturer, algo.id, [[alice, 'both'], [bob, 'start']])
    const a = await publishedAssignment(lecturer, algo.id)
    await handIn(lecturer, alice, a.id, 12)
    await releaseGrades(lecturer, a.id)
    await tap(lecturer, algo.id, alice, 1)
    await withTestPoints(lecturer, algo.id, 2)
    const mcqTest = await givenTest(lecturer, algo.id, { mcqOnly: true, title: 'Quiz' })
    await sit(mcqTest, alice, { mcq: 'right' })
    await finish(lecturer, mcqTest)
    const shortTest = await givenTest(lecturer, algo.id, { title: 'CA 1' })
    await sit(shortTest, alice, { mcq: 'right', short: { text: 'Stable', mark: 2 } })
    await finish(lecturer, shortTest)
    await releaseResults(lecturer, shortTest.id)

    async function countQueries(fn: () => Promise<unknown>) {
      const before = queryCount
      await fn()
      return queryCount - before
    }

    // Five students on the roster, two with data.
    const smallCourse = await countQueries(() => getCourseCa(lecturer, algo.id))
    const smallMine = await countQueries(() => getMyCa(alice, algo.id))

    // Give the other three check-ins, graded hand-ins and taps: no more queries.
    await heldSession(lecturer, algo.id, [[alice, 'both'], ...others.map((o): [Ctx, 'both'] => [o, 'both'])])
    const b = await publishedAssignment(lecturer, algo.id, { title: 'Second' })
    for (const o of others) {
      await handIn(lecturer, o, b.id, 10)
      await tap(lecturer, algo.id, o, 1, 2)
      await sit(mcqTest, o, { mcq: 'wrong' })
      await sit(shortTest, o, { mcq: 'right', short: { text: 'Because', mark: 1 } })
    }
    await releaseGrades(lecturer, b.id)
    for (let i = 0; i < 5; i++) await addStudent(cls, `Late ${i}`, `UB${20 + i}`)

    const { rows } = await getCourseCa(lecturer, algo.id)
    expect(rows).toHaveLength(10)
    // Best 2 of the two released tests: the quiz (0) and CA 1 (3 / 4) → (0 + 0.75) / 2 → 3.75.
    expect(component(rowOf(rows, others[0]), 'tests')).toMatchObject({ score: 3.75, status: 'scored' })
    expect(await countQueries(() => getCourseCa(lecturer, algo.id))).toBe(smallCourse)
    expect(await countQueries(() => getMyCa(alice, algo.id))).toBe(smallMine)
    // Exact, so a new query is a deliberate change. Tests add four of these: the course's tests,
    // their attempts and the two score queries. Settings are two: the course's and its named CAs.
    expect(smallCourse).toBe(19)
    expect(smallMine).toBe(20)
  })
  it('named CAs: each is its own part, scored on its own tests; a test given no CA counts in the first', async () => {
    const { lecturer, algo, alice } = await setup()
    const saved = await updateCaSettings(lecturer, algo.id, {
      ...DEFAULT_SETTINGS,
      assignmentPoints: 10,
      testPoints: 999, // ignored: with named CAs the test points are their sum
      groups: [
        { id: null, name: 'CA 1', points: 4, bestOf: null },
        { id: null, name: 'CA 2', points: 6, bestOf: null },
      ],
    })
    expect(saved.testPoints).toBe(10)
    const [ca1, ca2] = saved.groups.map((g) => g.id!)
    expect(await getCaSettings(db, algo.id)).toEqual(saved)

    const inCa2 = await givenTest(lecturer, algo.id, { mcqOnly: true, title: 'Quiz', caGroupId: ca2 })
    const noCa = await givenTest(lecturer, algo.id, { mcqOnly: true, title: 'Other' })
    await sit(inCa2, alice, { mcq: 'right' })
    await sit(noCa, alice, { mcq: 'wrong' })
    await finish(lecturer, inCa2)
    await finish(lecturer, noCa)

    const { rows } = await getCourseCa(lecturer, algo.id)
    const parts = rowOf(rows, alice).result.components.filter((c) => c.key === 'tests')
    expect(parts).toEqual([
      { key: 'tests', id: `tests:${ca1}`, name: 'CA 1', points: 4, ratio: 0, score: 0, status: 'scored' },
      { key: 'tests', id: `tests:${ca2}`, name: 'CA 2', points: 6, ratio: 1, score: 6, status: 'scored' },
    ])
    expect((await getMyCa(alice, algo.id)).result).toEqual(rowOf(rows, alice).result)
  })

  it("getMyCa lists the tests in each CA with the student's mark and whether best N keeps it", async () => {
    const { lecturer, algo, alice } = await setup()
    const saved = await updateCaSettings(lecturer, algo.id, {
      ...DEFAULT_SETTINGS,
      assignmentPoints: 10,
      groups: [
        { id: null, name: 'CA 1', points: 4, bestOf: 1 },
        { id: null, name: 'CA 2', points: 6, bestOf: null },
      ],
    })
    const [ca1, ca2] = saved.groups.map((g) => g.id!)
    const missed = await givenTest(lecturer, algo.id, { mcqOnly: true, title: 'Quiz 1', caGroupId: ca1 })
    const best = await givenTest(lecturer, algo.id, { mcqOnly: true, title: 'Quiz 2', caGroupId: ca1 })
    const other = await givenTest(lecturer, algo.id, { mcqOnly: true, title: 'Quiz 3', caGroupId: ca2 })
    await sit(missed, alice, { mcq: 'wrong' })
    await sit(best, alice, { mcq: 'right' })
    await sit(other, alice, { mcq: 'wrong' })
    for (const t of [missed, best, other]) await finish(lecturer, t)

    const mine = await getMyCa(alice, algo.id)
    const line = (title: string) => mine.tests.find((t) => t.title === title)
    expect(mine.tests).toHaveLength(3)
    // CA 1 keeps its best test only; CA 2 has no best N, so every test counts, a 0 included.
    expect(line('Quiz 1')).toMatchObject({ groupId: ca1, score: 0, counted: false, catchUp: false })
    expect(line('Quiz 2')).toMatchObject({ groupId: ca1, counted: true })
    expect(line('Quiz 2')!.score).toBe(line('Quiz 2')!.outOf)
    expect(line('Quiz 3')).toMatchObject({ groupId: ca2, score: 0, counted: true })
    expect(mine.result.components.find((c) => c.id === `tests:${ca1}`)).toMatchObject({ ratio: 1, score: 4 })
  })

  it("a named CA with no counting test hasn't started; removing it moves its tests to the first", async () => {
    const { lecturer, algo, alice } = await setup()
    const saved = await updateCaSettings(lecturer, algo.id, {
      ...DEFAULT_SETTINGS,
      assignmentPoints: 10,
      groups: [
        { id: null, name: 'CA 1', points: 5, bestOf: null },
        { id: null, name: 'CA 2', points: 5, bestOf: null },
      ],
    })
    const [ca1, ca2] = saved.groups.map((g) => g.id!)
    const quiz = await givenTest(lecturer, algo.id, { mcqOnly: true, caGroupId: ca2 })
    await sit(quiz, alice, { mcq: 'right' })
    await finish(lecturer, quiz)
    let parts = rowOf((await getCourseCa(lecturer, algo.id)).rows, alice).result.components
    expect(parts.find((c) => c.id === `tests:${ca1}`)).toMatchObject({ status: 'not_started', score: null })
    expect(parts.find((c) => c.id === `tests:${ca2}`)).toMatchObject({ status: 'scored', score: 5 })

    // CA 2 removed, CA 1 renamed and given all 10 points: the quiz now counts in it, kept by id.
    await updateCaSettings(lecturer, algo.id, {
      ...DEFAULT_SETTINGS,
      assignmentPoints: 10,
      groups: [{ id: ca1, name: 'Tests', points: 10, bestOf: null }],
    })
    parts = rowOf((await getCourseCa(lecturer, algo.id)).rows, alice).result.components
    expect(parts.filter((c) => c.key === 'tests')).toEqual([
      { key: 'tests', id: `tests:${ca1}`, name: 'Tests', points: 10, ratio: 1, score: 10, status: 'scored' },
    ])
  })

  it('refuses a named CA id from another course, and duplicate names', async () => {
    const { lecturer, algo, cls } = await setup()
    const other = await createCourse(lecturer, { classId: cls.id, title: 'Networks', semester: 1 })
    const saved = await updateCaSettings(lecturer, other.id, {
      ...DEFAULT_SETTINGS,
      assignmentPoints: 10,
      groups: [{ id: null, name: 'CA 1', points: 10, bestOf: null }],
    })
    const foreign = saved.groups[0].id
    await expect(
      updateCaSettings(lecturer, algo.id, { ...DEFAULT_SETTINGS, assignmentPoints: 10, groups: [{ id: foreign, name: 'CA 1', points: 10, bestOf: null }] }),
    ).rejects.toMatchObject({ code: 'VALIDATION', details: { reason: 'shape' } })
    await expect(
      updateCaSettings(lecturer, algo.id, {
        ...DEFAULT_SETTINGS,
        assignmentPoints: 10,
        groups: [
          { id: null, name: 'CA 1', points: 5, bestOf: null },
          { id: null, name: 'ca 1', points: 5, bestOf: null },
        ],
      }),
    ).rejects.toMatchObject({ code: 'VALIDATION', details: { reason: 'groupName' } })
    // A test can only be put in one of its own course's CAs.
    await updateCaSettings(lecturer, algo.id, {
      ...DEFAULT_SETTINGS,
      assignmentPoints: 10,
      groups: [{ id: null, name: 'CA 1', points: 10, bestOf: null }],
    })
    await expect(givenTest(lecturer, algo.id, { caGroupId: foreign! })).rejects.toMatchObject({
      code: 'VALIDATION',
      details: { reason: 'caGroup' },
    })
  })

  it('a practice test never counts, nor its results; switched into the CA after release, it counts at once', async () => {
    const { lecturer, algo, alice, bob } = await setup()
    await withTestPoints(lecturer, algo.id)
    const practice = await givenTest(lecturer, algo.id, { mcqOnly: true, countsInCa: false })
    await sit(practice, alice, { mcq: 'right' })
    await sit(practice, bob, { mcq: 'wrong' })
    await finish(lecturer, practice)

    let rows = (await getCourseCa(lecturer, algo.id)).rows
    expect(component(rowOf(rows, alice), 'tests')).toMatchObject({ status: 'not_started', score: null })

    await setTestCa(lecturer, practice.id, { countsInCa: true, caGroupId: null })
    rows = (await getCourseCa(lecturer, algo.id)).rows
    expect(component(rowOf(rows, alice), 'tests')).toMatchObject({ status: 'scored', score: 10 })
    expect(component(rowOf(rows, bob), 'tests')).toMatchObject({ status: 'scored', score: 0 })

    await setTestCa(lecturer, practice.id, { countsInCa: false, caGroupId: null })
    rows = (await getCourseCa(lecturer, algo.id)).rows
    expect(component(rowOf(rows, alice), 'tests')).toMatchObject({ status: 'not_started' })
  })

  it("only the test's lecturer can switch it in or out of the CA", async () => {
    const { lecturer, colleague, algo, alice } = await setup()
    const quiz = await givenTest(lecturer, algo.id, { mcqOnly: true })
    for (const ctx of [colleague, alice]) {
      await expect(setTestCa(ctx, quiz.id, { countsInCa: false, caGroupId: null })).rejects.toMatchObject({ code: 'FORBIDDEN' })
    }
    await expect(setTestCa(lecturer, quiz.id, { countsInCa: 'no' })).rejects.toMatchObject({ code: 'VALIDATION' })
  })
})
