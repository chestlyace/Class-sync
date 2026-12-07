import { eq } from 'drizzle-orm'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { createClass } from '@/server/classes/service'
import { createCourse } from '@/server/courses/service'
import type { Db } from '@/server/db'
import { class_, course, notification, school, user } from '@/server/db/schema'
import { pushPayload, type PushKind, type PushVars } from '@/server/push/payload'
import type { PushItem } from '@/server/push/send'
import { createSchool } from '@/server/schools/service'
import { createTestDb } from '@/test/db'
import { ctxFor, makeUser } from '@/test/factories'
import { inboxKey, recordInbox, reviveVars } from './store'

const HOUR = 3_600_000

describe('inbox store', () => {
  let db: Db

  beforeAll(async () => {
    db = await createTestDb()
  })
  afterEach(async () => {
    await db.delete(notification)
    await db.delete(course)
    await db.delete(class_)
    await db.delete(school)
    await db.delete(user)
  })

  async function setup() {
    const lecturer = ctxFor(db, await makeUser(db, { role: 'lecturer' }))
    const student = await makeUser(db, { role: 'student' })
    const sch = await createSchool(lecturer, { name: `School ${crypto.randomUUID()}`, town: 'Buea' })
    const cls = await createClass(lecturer, { schoolId: sch.id, name: 'CS L3', academicYear: '2026/27' })
    const algo = await createCourse(lecturer, { classId: cls.id, title: 'Algorithms', semester: 1 })
    return { student, algo }
  }

  function item(userId: string, kind: PushKind, vars: Partial<PushVars> & { tag: string }): PushItem {
    return { userId, payload: pushPayload(kind, 'en', { url: '/dashboard', courseTitle: 'Algorithms', ...vars }) }
  }

  const rowsOf = (userId: string) => db.select().from(notification).where(eq(notification.userId, userId))

  it('records inbox kinds and skips push-only kinds', async () => {
    const { student, algo } = await setup()
    const at = new Date('2026-11-30T09:00:00Z')
    const written = await recordInbox(
      db,
      [
        item(student.id, 'assignmentPublished', { tag: 'assignment-a1', courseId: algo.id, assignmentTitle: 'Essay' }),
        item(student.id, 'checkInOpened', { tag: 'checkin-w1', courseId: algo.id, closesAt: at }),
      ],
      at,
    )
    expect(written).toBe(1)
    const rows = await rowsOf(student.id)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ kind: 'assignmentPublished', readAt: null, courseId: algo.id, inboxKey: 'assignment-a1' })
  })

  it('same tag replaces and becomes unread again', async () => {
    const { student, algo } = await setup()
    const first = new Date('2026-11-30T09:00:00Z')
    await recordInbox(db, [item(student.id, 'classCancelled', { tag: 'T', courseId: algo.id })], first)
    await db.update(notification).set({ readAt: first })
    const second = new Date(first.getTime() + HOUR)
    await recordInbox(db, [item(student.id, 'classReinstated', { tag: 'T', courseId: algo.id })], second)
    const rows = await rowsOf(student.id)
    expect(rows).toHaveLength(1)
    expect(rows[0].kind).toBe('classReinstated')
    expect(rows[0].readAt).toBeNull()
    expect(rows[0].updatedAt.getTime()).toBe(second.getTime())
  })

  it('notes and topics on the same day stay apart; next day is a new item', async () => {
    const { student, algo } = await setup()
    const tag = `notes-${algo.id}`
    const day1 = new Date('2026-11-30T09:00:00Z')
    await recordInbox(
      db,
      [
        item(student.id, 'notesAdded', { tag, courseId: algo.id, itemTitle: 'Week 1' }),
        item(student.id, 'topicReleased', { tag, courseId: algo.id, topicTitle: 'Sorting' }),
      ],
      day1,
    )
    expect(await rowsOf(student.id)).toHaveLength(2)
    // Same day again: still the same notes item.
    await recordInbox(db, [item(student.id, 'notesAdded', { tag, courseId: algo.id })], new Date(day1.getTime() + HOUR))
    expect(await rowsOf(student.id)).toHaveLength(2)
    await recordInbox(db, [item(student.id, 'notesAdded', { tag, courseId: algo.id })], new Date(day1.getTime() + 24 * HOUR))
    expect(await rowsOf(student.id)).toHaveLength(3)
    expect(inboxKey('notesAdded', tag, day1)).not.toBe(inboxKey('topicReleased', tag, day1))
  })

  it('stores vars that revive to the same values', async () => {
    const { student, algo } = await setup()
    const dueAt = new Date('2026-12-05T17:00:00Z')
    await recordInbox(
      db,
      [item(student.id, 'assignmentPublished', { tag: 'assignment-a2', courseId: algo.id, assignmentTitle: 'Lab', dueAt })],
      new Date('2026-11-30T09:00:00Z'),
    )
    const [row] = await rowsOf(student.id)
    const vars = reviveVars(row.vars)
    expect(vars.dueAt?.getTime()).toBe(dueAt.getTime())
    expect(vars.assignmentTitle).toBe('Lab')
  })

  it('deleting the course removes its items', async () => {
    const { student, algo } = await setup()
    await recordInbox(
      db,
      [item(student.id, 'timetableChanged', { tag: `timetable-${algo.id}`, courseId: algo.id })],
      new Date('2026-11-30T09:00:00Z'),
    )
    expect(await rowsOf(student.id)).toHaveLength(1)
    await db.delete(course).where(eq(course.id, algo.id))
    expect(await rowsOf(student.id)).toHaveLength(0)
  })

  it('two pushes for the same item in one batch keep the last', async () => {
    const { student, algo } = await setup()
    await recordInbox(
      db,
      [
        item(student.id, 'classCancelled', { tag: 'T2', courseId: algo.id }),
        item(student.id, 'classReinstated', { tag: 'T2', courseId: algo.id }),
      ],
      new Date('2026-11-30T09:00:00Z'),
    )
    const rows = await rowsOf(student.id)
    expect(rows).toHaveLength(1)
    expect(rows[0].kind).toBe('classReinstated')
  })
})
