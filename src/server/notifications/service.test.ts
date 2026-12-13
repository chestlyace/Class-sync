import { eq } from 'drizzle-orm'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import type { Locale } from '@/server/core/context'
import type { Db } from '@/server/db'
import { notification, user } from '@/server/db/schema'
import { pushPayload, type PushKind, type PushVars } from '@/server/push/payload'
import { createTestDb } from '@/test/db'
import { ctxFor, makeUser } from '@/test/factories'
import { listNotifications, markAllRead, markRead, pruneNotifications, unreadCount } from './service'
import { recordInbox } from './store'

const HOUR = 3_600_000
const DAY = 24 * HOUR

describe('inbox service', () => {
  let db: Db

  beforeAll(async () => {
    db = await createTestDb()
  })
  afterEach(async () => {
    await db.delete(notification)
    await db.delete(user)
  })

  const varsFor = (n: number): PushVars => ({
    courseTitle: 'Algorithms',
    assignmentTitle: `Essay ${n}`,
    url: `/assignments/a${n}`,
    tag: `assignment-a${n}`,
  })

  /** Writes inbox items for `userId` through the real writer, one per `at`. */
  async function write(userId: string, kind: PushKind, ats: Date[], vars: (n: number) => PushVars = varsFor) {
    for (const [n, at] of ats.entries()) {
      await recordInbox(db, [{ userId, payload: pushPayload(kind, 'en', vars(n)) }], at)
    }
  }

  const start = new Date('2026-11-30T08:00:00Z')
  const hours = (n: number) => Array.from({ length: n }, (_, i) => new Date(start.getTime() + i * HOUR))

  it('lists newest first with unread flags and counts', async () => {
    const me = ctxFor(db, await makeUser(db, { role: 'student' }))
    await write(me.user.id, 'assignmentPublished', hours(3))
    const { items } = await listNotifications(me)
    await markRead(me, items[2].id)
    expect(await unreadCount(me)).toBe(2)
    const again = await listNotifications(me)
    expect(again.items.map((i) => i.body)).toEqual([
      expect.stringContaining('Essay 2'),
      expect.stringContaining('Essay 1'),
      expect.stringContaining('Essay 0'),
    ])
    expect(again.items.map((i) => i.unread)).toEqual([true, true, false])
    expect(again.items[0]).toMatchObject({ title: 'Algorithms', url: '/assignments/a2', kind: 'assignmentPublished' })
  })

  it("renders in the reader's current locale", async () => {
    const student = await makeUser(db, { role: 'student', locale: 'en' })
    await write(student.id, 'assignmentPublished', hours(1))
    await db.update(user).set({ locale: 'fr' }).where(eq(user.id, student.id))
    const reader = ctxFor(db, { ...student, locale: 'fr' as Locale })
    const { items } = await listNotifications(reader)
    expect(items[0].body).toBe(pushPayload('assignmentPublished', 'fr', varsFor(0)).body)
    expect(items[0].body).not.toBe(pushPayload('assignmentPublished', 'en', varsFor(0)).body)
  })

  it('grouped items use the grouped wording', async () => {
    const me = ctxFor(db, await makeUser(db, { role: 'student' }))
    await write(me.user.id, 'notesAdded', hours(1), () => ({
      courseTitle: 'Algorithms',
      itemTitle: 'Week 1',
      url: '/courses/c1/notes',
      tag: 'notes-c1',
    }))
    const { items } = await listNotifications(me)
    expect(items[0]).toMatchObject({ title: 'Algorithms', body: 'New notes were added.' })
  })

  it('markRead only touches your own items', async () => {
    const a = ctxFor(db, await makeUser(db, { role: 'student' }))
    const b = ctxFor(db, await makeUser(db, { role: 'student' }))
    await write(a.user.id, 'assignmentPublished', hours(1))
    const [item] = (await listNotifications(a)).items
    await expect(markRead(b, item.id)).rejects.toMatchObject({ code: 'NOT_FOUND' })
    expect(await unreadCount(a)).toBe(1)
    await markRead(a, item.id)
    await markRead(a, item.id)
    expect(await unreadCount(a)).toBe(0)
  })

  it('markAllRead clears the count', async () => {
    const me = ctxFor(db, await makeUser(db, { role: 'student' }))
    await write(me.user.id, 'assignmentPublished', hours(2))
    expect(await markAllRead(me)).toBe(2)
    expect(await unreadCount(me)).toBe(0)
    expect(await markAllRead(me)).toBe(0)
  })

  it('lists only unread items when asked', async () => {
    const me = ctxFor(db, await makeUser(db, { role: 'student' }))
    await write(me.user.id, 'assignmentPublished', hours(3))
    const { items } = await listNotifications(me)
    await markRead(me, items[0].id)
    const unread = await listNotifications(me, { unreadOnly: true })
    expect(unread.items.map((i) => i.id)).toEqual([items[1].id, items[2].id])
    expect(unread.items.every((i) => i.unread)).toBe(true)
  })

  it('pages with limit and before', async () => {
    const me = ctxFor(db, await makeUser(db, { role: 'student' }))
    await write(me.user.id, 'assignmentPublished', hours(25))
    const first = await listNotifications(me, { limit: 20 })
    expect(first.items).toHaveLength(20)
    expect(first.more).toBe(true)
    const rest = await listNotifications(me, { limit: 20, before: first.items[19].at })
    expect(rest.items).toHaveLength(5)
    expect(rest.more).toBe(false)
  })

  it('prune removes items older than 90 days only', async () => {
    const me = ctxFor(db, await makeUser(db, { role: 'student' }))
    const now = new Date('2026-11-30T08:00:00Z')
    await write(me.user.id, 'assignmentPublished', [
      new Date(now.getTime() - 91 * DAY),
      new Date(now.getTime() - 89 * DAY),
    ])
    expect(await pruneNotifications(db, now)).toBe(1)
    expect((await listNotifications(me)).items).toHaveLength(1)
  })
})
