import { eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { joinClassAsLecturer } from '@/server/classes/service'
import type { Db } from '@/server/db'
import { notification, pushSubscription } from '@/server/db/schema'
import { setEmailDbForTests } from '@/server/email/db'
import { setAfterResponseForTests } from '@/server/lib/after-response'
import { setupNotes } from '@/server/notes/test-support'
import { pushClassCancelled, pushClassReinstated } from '@/server/push/course-events'
import { pushPayload } from '@/server/push/payload'
import { sendPush, setPushClientForTests, type PushClient } from '@/server/push/send'
import type { Occurrence } from '@/server/schedule/occurrences'
import { createTestDb } from '@/test/db'
import { ctxFor, makeUser } from '@/test/factories'

let db: Db
let fx: Awaited<ReturnType<typeof setupNotes>>
/** Work scheduled with runAfterResponse, awaited by `flush`. */
let pending: Promise<void>[] = []
const flush = async () => {
  await Promise.all(pending)
  pending = []
}

beforeEach(async () => {
  db = await createTestDb()
  fx = await setupNotes(db)
  setAfterResponseForTests((task) => {
    pending.push(task())
  })
  // queuePush calls sendPush without a db: point its default connection at this test database.
  // Set after setupNotes, whose own colleague-joined push must not land in the inbox.
  setEmailDbForTests(db)
  vi.stubEnv('NEXT_PUBLIC_VAPID_PUBLIC_KEY', '')
  vi.stubEnv('VAPID_PRIVATE_KEY', '')
}, 120_000)

afterEach(() => {
  setAfterResponseForTests(null)
  setEmailDbForTests(null)
  setPushClientForTests(null)
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

const rowsOf = (userId: string) => db.select().from(notification).where(eq(notification.userId, userId))

const assignmentItem = (userId: string, courseId: string) => ({
  userId,
  payload: pushPayload('assignmentPublished', 'en', {
    courseTitle: 'Biology',
    assignmentTitle: 'Essay',
    url: '/assignments/a1',
    tag: 'assignment-a1',
    courseId,
  }),
})

describe('inbox from the push path', () => {
  it('writes inbox rows with no VAPID keys and no devices', async () => {
    const result = await sendPush([assignmentItem(fx.alice.user.id, fx.courseA)], db)
    expect(result.skipped).toBe(1)
    const rows = await rowsOf(fx.alice.user.id)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ kind: 'assignmentPublished', courseId: fx.courseA, url: '/assignments/a1' })
  })

  it('an inbox failure does not stop the push', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const send = vi.fn<PushClient['send']>(async () => {})
    setPushClientForTests({ send })
    const userId = fx.alice.user.id
    await db
      .insert(pushSubscription)
      .values({ userId, endpoint: 'https://push.example/alice', p256dh: 'p', auth: 'a', label: 'Chrome' })
    // A course that doesn't exist: the inbox insert fails on its foreign key.
    await sendPush([assignmentItem(userId, 'no-such-course')], db)
    expect(send).toHaveBeenCalledTimes(1)
    expect(await rowsOf(userId)).toHaveLength(0)
  })

  it('class cancelled then reinstated leaves one item per student', async () => {
    const occ: Occurrence = {
      key: 'slot:s1:2026-11-10',
      courseId: fx.courseA,
      date: '2026-11-10',
      startsAt: new Date('2026-11-10T07:00:00Z'),
      endsAt: new Date('2026-11-10T09:00:00Z'),
      room: 'B2',
      requireOnCampus: false,
      online: false,
      autoMeet: false,
      status: null,
      source: { kind: 'slot', slotId: 's1' },
    }
    await pushClassCancelled(db, occ)
    await flush()
    await pushClassReinstated(db, occ)
    await flush()
    for (const s of [fx.alice, fx.bob, fx.carol, fx.dave]) {
      const rows = await rowsOf(s.user.id)
      expect(rows).toHaveLength(1)
      expect(rows[0]).toMatchObject({ kind: 'classReinstated', courseId: fx.courseA, readAt: null })
    }
  })

  it('a colleague joining the class lands in the other lecturers’ inbox, tied to the class', async () => {
    const colleague = ctxFor(db, await makeUser(db, { role: 'lecturer', name: 'Dr Colleague' }))
    await joinClassAsLecturer(colleague, fx.cls.lecturerCode!)
    await flush()
    const rows = await rowsOf(fx.lecturer.user.id)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ kind: 'colleagueJoinedClass', classId: fx.cls.id, courseId: null })
  })
})
