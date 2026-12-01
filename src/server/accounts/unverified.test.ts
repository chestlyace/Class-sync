import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Db } from '@/server/db'
import { account, adminAction, session, user } from '@/server/db/schema'
import { createTestDb } from '@/test/db'
import { makeUser } from '@/test/factories'
import { deleteStaleUnverified, sendVerifyReminders, type ReminderTarget } from './unverified'

const DAY = 86_400_000
const NOW = new Date('2026-12-01T06:00:00Z')
const daysAgo = (d: number) => new Date(NOW.getTime() - d * DAY)

let db: Db

/** An account that signed up by email and never confirmed anything, created `age` days ago. */
async function pending(age: number, extra: Partial<typeof user.$inferInsert> = {}) {
  const u = await makeUser(db, { role: 'student', emailVerified: false })
  await db.update(user).set({ createdAt: daysAgo(age), ...extra }).where(eq(user.id, u.id))
  return u
}

async function row(id: string) {
  const [r] = await db.select().from(user).where(eq(user.id, id))
  return r
}

beforeEach(async () => {
  db = await createTestDb()
})

describe('sendVerifyReminders', () => {
  it('reminds pending accounts at least 2 days old, once, with their language', async () => {
    const due = await pending(3)
    const french = await pending(10, { locale: 'fr' })
    const tooNew = await pending(1)
    const sent: ReminderTarget[] = []

    const result = await sendVerifyReminders(db, NOW, async (t) => void sent.push(t))

    expect(result).toEqual({ reminded: 2, failed: 0 })
    expect(sent.map((t) => t.email).sort()).toEqual([due.email, french.email].sort())
    expect(sent.find((t) => t.email === french.email)?.locale).toBe('fr')
    expect((await row(due.id))?.verifyReminderSentAt).toEqual(NOW)
    expect((await row(tooNew.id))?.verifyReminderSentAt).toBeNull()

    const again = await sendVerifyReminders(db, NOW, async (t) => void sent.push(t))
    expect(again).toEqual({ reminded: 0, failed: 0 })
    expect(sent).toHaveLength(2)
  })

  it('leaves out confirmed emails, confirmed phones, anyone who signed in, and suspended accounts', async () => {
    await makeUser(db, { emailVerified: true })
    await pending(5, { phoneNumber: '+237600000001', phoneNumberVerified: true })
    await pending(5, { lastSignInAt: daysAgo(4) })
    await pending(5, { suspendedAt: daysAgo(1) })
    const sent: ReminderTarget[] = []

    expect(await sendVerifyReminders(db, NOW, async (t) => void sent.push(t))).toEqual({ reminded: 0, failed: 0 })
    expect(sent).toEqual([])
  })

  it('sends at most `limit` per run, oldest first', async () => {
    const oldest = await pending(20)
    const middle = await pending(10)
    await pending(5)
    const sent: ReminderTarget[] = []

    await sendVerifyReminders(db, NOW, async (t) => void sent.push(t), { limit: 2 })

    expect(sent.map((t) => t.email)).toEqual([oldest.email, middle.email])
  })

  it('counts a failed send and does not retry it', async () => {
    const u = await pending(3)

    const result = await sendVerifyReminders(db, NOW, async () => {
      throw new Error('provider down')
    })

    expect(result).toEqual({ reminded: 0, failed: 1 })
    expect((await row(u.id))?.verifyReminderSentAt).toEqual(NOW)
  })
})

describe('deleteStaleUnverified', () => {
  it('deletes pending accounts over 30 days old reminded at least 7 days ago, with their sign-in rows', async () => {
    const stale = await pending(31, { verifyReminderSentAt: daysAgo(8) })
    await db.insert(account).values({ id: crypto.randomUUID(), accountId: stale.id, providerId: 'credential', userId: stale.id, password: 'x', createdAt: NOW, updatedAt: NOW })
    await db.insert(session).values({ id: crypto.randomUUID(), token: crypto.randomUUID(), userId: stale.id, expiresAt: NOW, createdAt: NOW, updatedAt: NOW })

    expect(await deleteStaleUnverified(db, NOW)).toEqual({ deleted: 1, skipped: 0 })
    expect(await row(stale.id)).toBeUndefined()
    expect(await db.select().from(account).where(eq(account.userId, stale.id))).toEqual([])
  })

  it('keeps recent reminders, never-reminded, younger, signed-in, phone-verified and email-verified accounts', async () => {
    const keep = [
      await pending(31, { verifyReminderSentAt: daysAgo(3) }),
      await pending(31),
      await pending(20, { verifyReminderSentAt: daysAgo(10) }),
      await pending(40, { verifyReminderSentAt: daysAgo(10), lastSignInAt: daysAgo(2) }),
      await pending(40, { verifyReminderSentAt: daysAgo(10), phoneNumber: '+237600000002', phoneNumberVerified: true }),
      await pending(40, { verifyReminderSentAt: daysAgo(10), emailVerified: true }),
    ]

    expect(await deleteStaleUnverified(db, NOW)).toEqual({ deleted: 0, skipped: 0 })
    for (const u of keep) expect(await row(u.id)).toBeDefined()
  })

  it('skips an account something still points at, and deletes the rest', async () => {
    const admin = await makeUser(db)
    const audited = await pending(40, { verifyReminderSentAt: daysAgo(10) })
    const plain = await pending(40, { verifyReminderSentAt: daysAgo(10) })
    await db.insert(adminAction).values({ adminId: admin.id, action: 'resend_verification', targetUserId: audited.id, reason: null })

    expect(await deleteStaleUnverified(db, NOW)).toEqual({ deleted: 1, skipped: 1 })
    expect(await row(audited.id)).toBeDefined()
    expect(await row(plain.id)).toBeUndefined()
  })

  it('deletes at most `limit` per run', async () => {
    for (let i = 0; i < 3; i++) await pending(40, { verifyReminderSentAt: daysAgo(10) })

    expect(await deleteStaleUnverified(db, NOW, { limit: 2 })).toEqual({ deleted: 2, skipped: 0 })
    expect(await deleteStaleUnverified(db, NOW, { limit: 2 })).toEqual({ deleted: 1, skipped: 0 })
  })
})
