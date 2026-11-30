import { and, asc, eq, inArray, isNotNull, or, sql } from 'drizzle-orm'
import { now } from '@/server/core/clock'
import type { Db } from '@/server/db'
import {
  assignment,
  caTestGroup,
  courseCaSettings,
  courseTest,
  participationEvent,
  submission,
  testAttempt,
  testQuestion,
} from '@/server/db/schema'
import type { CourseRosterRow } from '@/server/courses/roster'
import { enrollmentStartsFor } from '@/server/attendance/enrollment'
import { loadStatusMatrixForRoster } from '@/server/attendance/matrix'
import { summarize, type AttendanceStatus } from '@/server/attendance/status'
import { eligibleStudentsForTests, satAttempts } from '@/server/tests/catch-up'
import { answersFinalAt, endsAt, type TestTiming } from '@/server/tests/phase'
import { loadTestScores } from '@/server/tests/scores'
import { attendanceRatio, type CaInput } from './compute'
import { DEFAULT_SETTINGS, type CaSettings } from './rules'

/** Everything `computeCa` and the slipping flag need about one student. */
/**
 * One test that counts in the student's CA, in the same order as `input.tests`: the original
 * test's title, the mark from its source (the catch-up they sat last, else the test itself).
 */
export type CaTestLine = {
  testId: string
  title: string
  score: number
  outOf: number
  /** Its named CA; null when the course has none. */
  groupId: string | null
  /** The mark comes from a catch-up. */
  catchUp: boolean
}

export type StudentCaInputs = {
  input: CaInput
  /** (present + 0.5 × partial) / counted sessions; null when no session counts yet. */
  attendanceRatio: number | null
  /** Sessions with a present, partial or absent status (not "not taken", not not_enrolled). */
  countedSessions: number
  /**
   * Assignments with no hand-in at all: released ones, plus unreleased ones past due. A hand-in
   * still waiting for its mark is pending, not missing; assignments due before the student
   * joined the course don't count against them.
   */
  missingWork: number
  /** The tests that count, with their marks, in the order of `input.tests`. */
  tests: CaTestLine[]
}

/** A course's CA settings with its named CAs (in order), or the defaults when the lecturer hasn't saved any. */
export async function getCaSettings(db: Db, courseId: string): Promise<CaSettings> {
  const [[row], groups] = await Promise.all([
    db
      .select({
        total: courseCaSettings.total,
        attendancePoints: courseCaSettings.attendancePoints,
        assignmentPoints: courseCaSettings.assignmentPoints,
        participationPoints: courseCaSettings.participationPoints,
        testPoints: courseCaSettings.testPoints,
        participationTarget: courseCaSettings.participationTarget,
        testsBestOf: courseCaSettings.testsBestOf,
      })
      .from(courseCaSettings)
      .where(eq(courseCaSettings.courseId, courseId)),
    db
      .select({ id: caTestGroup.id, name: caTestGroup.name, points: caTestGroup.points, bestOf: caTestGroup.bestOf })
      .from(caTestGroup)
      .where(eq(caTestGroup.courseId, courseId))
      .orderBy(asc(caTestGroup.position), asc(caTestGroup.createdAt)),
  ])
  if (!row) return { ...DEFAULT_SETTINGS, groups: [] }
  return { ...row, groups }
}

/**
 * The named CA a test counts in: its own when the course still has it, else the first (a test
 * from before the split, or whose CA was deleted). Null when the course has none.
 */
export function groupOfTest(groups: CaSettings['groups'], caGroupId: string | null): string | null {
  if (groups.length === 0) return null
  return groups.find((g) => g.id === caGroupId)?.id ?? groups[0].id
}

type TestForCa = TestTiming & {
  id: string
  title: string
  courseId: string
  weight: number
  countsInCa: boolean
  caGroupId: string | null
  hasShort: boolean
  resultsReleasedAt: Date | null
  catchUpOfId: string | null
  catchUpFor: 'missed' | 'picked' | null
  createdAt: Date
}

/**
 * Whether a test counts toward the CA at `at`: MCQ-only once its answers are final (the end plus
 * the grace, when its results show by themselves); with short answers once the lecturer has
 * released its results. A test not started yet (only a catch-up is loaded unstarted) never counts.
 */
function countsInCa(t: TestForCa, at: Date): boolean {
  if (t.startedAt === null) return false
  if (t.hasShort) return t.resultsReleasedAt !== null
  const finalAt = answersFinalAt(t)
  return finalAt !== null && at.getTime() >= finalAt.getTime()
}

/**
 * Loads the CA inputs of every given roster student at once. Pass the course's whole current
 * roster: whether a part has started for the class is worked out from it. The number of queries is fixed per
 * course — settings, the status matrix (a fixed handful), enrolment starts, published
 * assignments, their submissions, participation sums, the course's tests, their attempts, and
 * (when a test counts) the test scores; with catch-ups, also who sat them and who may still sit
 * one — never one per student or per test.
 *
 * On a released assignment: a graded hand-in counts its mark; a hand-in not graded yet is
 * pending and left out; no hand-in counts 0 and is missing work. An assignment due before the
 * student joined the course (class `joined_at` or include date, as attendance uses) is left out
 * and never missing, unless they handed it in and it was graded: work done counts.
 *
 * A test switched out of the CA (a practice test) never counts, nor do its catch-ups. With named
 * CAs, each test counts in its own (see `groupOfTest`), and a named CA has started once a test in
 * it counts.
 *
 * A test counts once released (see `countsInCa`): its score / out of, 0 for a student who never
 * joined it. A test that ended before the student joined the course is left out unless they took
 * it, as for assignments. A score still waiting for a confirmed mark is left out.
 *
 * Catch-ups are never their own line: each original test T gives at most one line per student S,
 * weighted by T. Its source is the catch-up of T that S sat (an attempt with at least one answer;
 * the latest joined, if several), else T. The line counts once its source counts, with the
 * source's score / out of. With T as the source, S is left out (pending) while they may still sit
 * a catch-up of T that does not count yet. "Took it", for the ended-before-joining rule, is an
 * attempt on T or a sat catch-up of T (which is then the source); opening a catch-up and
 * answering nothing is not taking it.
 *
 * A part has started for the class when: attendance — a roster student has a counted session;
 * assignments — a published assignment has its grades released; participation — a roster student
 * has a tap (taps on students who have left the roster don't count); tests — a test counts.
 */
export async function loadCaInputs(
  db: Db,
  courseId: string,
  roster: Pick<CourseRosterRow, 'studentId' | 'source'>[],
): Promise<{ settings: CaSettings; students: Map<string, StudentCaInputs> }> {
  const studentIds = roster.map((r) => r.studentId)
  const at = now()

  const [settings, matrix, starts, assignments, submissions, participation, tests, attempts] = await Promise.all([
    getCaSettings(db, courseId),
    loadStatusMatrixForRoster(db, courseId, roster),
    enrollmentStartsFor(db, courseId, roster),
    db
      .select({
        id: assignment.id,
        dueAt: assignment.dueAt,
        maxMark: assignment.maxMark,
        weight: assignment.weight,
        gradesReleasedAt: assignment.gradesReleasedAt,
      })
      .from(assignment)
      .where(and(eq(assignment.courseId, courseId), eq(assignment.status, 'published'))),
    studentIds.length === 0
      ? []
      : db
          .select({ assignmentId: submission.assignmentId, studentId: submission.studentId, mark: submission.mark })
          .from(submission)
          .innerJoin(assignment, eq(assignment.id, submission.assignmentId))
          .where(
            and(
              eq(assignment.courseId, courseId),
              eq(assignment.status, 'published'),
              inArray(submission.studentId, studentIds),
            ),
          ),
    // Every student with a tap in the course; only those on the roster start participation.
    db
      .select({
        studentId: participationEvent.studentId,
        net: sql<number>`sum(${participationEvent.delta})`.mapWith(Number),
      })
      .from(participationEvent)
      .where(eq(participationEvent.courseId, courseId))
      .groupBy(participationEvent.studentId),
    db
      .select({
        id: courseTest.id,
        title: courseTest.title,
        courseId: courseTest.courseId,
        weight: courseTest.weight,
        countsInCa: courseTest.countsInCa,
        caGroupId: courseTest.caGroupId,
        catchUpOfId: courseTest.catchUpOfId,
        catchUpFor: courseTest.catchUpFor,
        createdAt: courseTest.createdAt,
        startedAt: courseTest.startedAt,
        deadlineAt: courseTest.deadlineAt,
        endedAt: courseTest.endedAt,
        resultsReleasedAt: courseTest.resultsReleasedAt,
        // Qualified by hand: in a one-table select drizzle leaves columns unqualified.
        hasShort: sql<boolean>`exists (select 1 from ${testQuestion} q
          where q.test_id = ${courseTest}.id and q.kind = 'short')`,
      })
      .from(courseTest)
      // Started tests, and catch-ups even before they start: one not run yet keeps its students pending.
      .where(
        and(
          eq(courseTest.courseId, courseId),
          or(isNotNull(courseTest.startedAt), isNotNull(courseTest.catchUpOfId)),
        ),
      )
      .orderBy(asc(courseTest.startedAt), asc(courseTest.id)),
    studentIds.length === 0
      ? []
      : db
          .select({ testId: testAttempt.testId, studentId: testAttempt.studentId })
          .from(testAttempt)
          .innerJoin(courseTest, eq(courseTest.id, testAttempt.testId))
          .where(and(eq(courseTest.courseId, courseId), inArray(testAttempt.studentId, studentIds))),
  ])
  // Each line of the CA is an original test; its catch-ups (oldest first) only supply marks.
  // A practice test (switched out of the CA) and its catch-ups are left out altogether.
  const originals = tests.filter((t) => t.catchUpOfId === null && t.countsInCa)
  const catchUpsOf = new Map<string, TestForCa[]>(originals.map((t) => [t.id, []]))
  for (const t of tests) if (t.catchUpOfId !== null) catchUpsOf.get(t.catchUpOfId)?.push(t)
  for (const list of catchUpsOf.values()) {
    list.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime() || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  }
  const catchUps = [...catchUpsOf.values()].flat()
  const countingTests = [...originals, ...catchUps].filter((t) => countsInCa(t, at))
  const counts = new Set(countingTests.map((t) => t.id))
  const [testScores, sat, mayStillSit] = await Promise.all([
    // testId → studentId → score; two queries when a test or catch-up counts, none otherwise.
    loadTestScores(
      db,
      countingTests.map((t) => t.id),
      studentIds,
    ),
    // catch-up id → studentId → the attempt that sat it; one query, none without catch-ups.
    catchUps.length === 0 ? new Map<string, Map<string, { joinedAt: Date }>>() : satAttempts(db, catchUps.map((c) => c.id)),
    // Who may sit each catch-up that does not count yet; no query without such catch-ups.
    eligibleStudentsForTests(
      db,
      catchUps.filter((c) => !counts.has(c.id)),
      studentIds,
    ),
  ])
  const tookTest = new Set(attempts.map((a) => `${a.testId}:${a.studentId}`))

  const onRoster = new Set(studentIds)
  const netOf = new Map(participation.filter((p) => onRoster.has(p.studentId)).map((p) => [p.studentId, p.net]))
  // assignmentId:studentId → the hand-in's mark (null: handed in, not graded yet).
  const handIns = new Map(submissions.map((s) => [`${s.assignmentId}:${s.studentId}`, s.mark]))
  const released = assignments.filter((a) => a.gradesReleasedAt !== null)
  const overdue = assignments.filter((a) => a.gradesReleasedAt === null && a.dueAt.getTime() < at.getTime())

  const summaries = new Map(
    studentIds.map((studentId) => {
      const statuses: (AttendanceStatus | null)[] = []
      for (const row of matrix.values()) statuses.push(row.get(studentId)?.status ?? null)
      return [studentId, summarize(statuses)] as const
    }),
  )
  const groupOf = new Map(originals.map((t) => [t.id, groupOfTest(settings.groups, t.caGroupId)]))
  const groupsStarted: Record<string, boolean> = {}
  for (const t of countingTests) {
    const group = groupOf.get(t.catchUpOfId ?? t.id)
    if (group) groupsStarted[group] = true
  }
  const classStarted: CaInput['classStarted'] = {
    attendance: [...summaries.values()].some((a) => a.present + a.partial + a.absent > 0),
    assignments: released.length > 0,
    participation: netOf.size > 0,
    tests: countingTests.length > 0,
  }

  const students = new Map<string, StudentCaInputs>()
  for (const studentId of studentIds) {
    const attendance = summaries.get(studentId)!
    const countedSessions = attendance.present + attendance.partial + attendance.absent

    // No known enrolment date: everything counts (as attendance treats them as enrolled).
    const start = starts.get(studentId)
    const dueWhileEnrolled = (a: { dueAt: Date }) => start === undefined || a.dueAt.getTime() >= start.getTime()

    let missingWork = 0
    const assignmentInputs: CaInput['assignments'] = []
    for (const a of released) {
      const key = `${a.id}:${studentId}`
      const mark = handIns.get(key) ?? null
      if (mark !== null) {
        // Graded: counts, even when due before the student joined.
        assignmentInputs.push({ weight: a.weight, mark, maxMark: a.maxMark })
      } else if (!handIns.has(key) && dueWhileEnrolled(a)) {
        missingWork++
        assignmentInputs.push({ weight: a.weight, mark: null, maxMark: a.maxMark })
      }
      // Otherwise pending (handed in, not graded) or due before they joined: left out.
    }
    for (const a of overdue) if (dueWhileEnrolled(a) && !handIns.has(`${a.id}:${studentId}`)) missingWork++

    const testInputs: CaInput['tests'] = []
    const tests: CaTestLine[] = []
    for (const t of originals) {
      const ownCatchUps = catchUpsOf.get(t.id)!
      // The source of the mark: the catch-up they sat last, else the test itself.
      let source = t
      let latest: Date | null = null
      for (const c of ownCatchUps) {
        const joinedAt = sat.get(c.id)?.get(studentId)?.joinedAt
        if (joinedAt && (latest === null || joinedAt.getTime() > latest.getTime())) {
          source = c
          latest = joinedAt
        }
      }
      // A source that does not count yet: left out for now.
      if (!counts.has(source.id)) continue
      if (source === t) {
        // They may still sit a catch-up that does not count yet: pending, not 0.
        if (ownCatchUps.some((c) => mayStillSit.get(c.id)?.has(studentId))) continue
        // Ended before they joined and not taken: left out. Taken: counts, whenever it ended.
        // "Took" is an attempt on T or a sat catch-up; a sat catch-up is always the source, so
        // here only an attempt on T counts (a catch-up opened and left blank does not).
        const end = endsAt(t)
        const endedBeforeJoining = start !== undefined && end !== null && end.getTime() < start.getTime()
        const took = tookTest.has(`${t.id}:${studentId}`)
        if (endedBeforeJoining && !took) continue
      }
      // No attempt scores like an empty one: 0. The ratio is the source's; the weight is the test's.
      const score = testScores.get(source.id)?.get(studentId)
      if (!score || score.pendingShort > 0 || score.outOf <= 0) continue
      const groupId = groupOf.get(t.id) ?? null
      testInputs.push(groupId === null ? { weight: t.weight, ratio: score.score / score.outOf } : { weight: t.weight, ratio: score.score / score.outOf, groupId })
      tests.push({ testId: t.id, title: t.title, score: score.score, outOf: score.outOf, groupId, catchUp: source !== t })
    }

    students.set(studentId, {
      input: {
        attendance,
        assignments: assignmentInputs,
        participationNet: netOf.get(studentId) ?? 0,
        tests: testInputs,
        classStarted,
        groupsStarted,
      },
      attendanceRatio: attendanceRatio(attendance),
      countedSessions,
      missingWork,
      tests,
    })
  }
  return { settings, students }
}
