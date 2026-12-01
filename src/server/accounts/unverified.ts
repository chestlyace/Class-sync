import { and, asc, eq, inArray, isNull, lte } from 'drizzle-orm'
import type { Locale } from '@/server/core/context'
import { db as defaultDb, type Db } from '@/server/db'
import { user } from '@/server/db/schema'
import { isForeignKeyViolation } from '@/server/lib/db-errors'

/**
 * Accounts nobody ever got into: an email sign-up whose email was never confirmed, with no
 * confirmed WhatsApp number either, that never signed in. The daily run sends each one reminder
 * two days after sign-up, then deletes those still in that state 30 days after sign-up (at least
 * 7 days after the reminder, the life of its link). People with a mistyped address can then sign
 * up again; nothing of theirs exists, since an unconfirmed account cannot create or join anything.
 */

const DAY_MS = 86_400_000
export const REMIND_AFTER_DAYS = 2
export const DELETE_AFTER_DAYS = 30
export const REMINDER_LINK_DAYS = 7
const MAX_REMINDERS_PER_RUN = 50
const MAX_DELETES_PER_RUN = 100

export type ReminderTarget = { id: string; email: string; locale: Locale }

const neverInside = and(
  eq(user.emailVerified, false),
  eq(user.phoneNumberVerified, false),
  isNull(user.lastSignInAt),
  isNull(user.suspendedAt),
)

const daysBefore = (now: Date, days: number) => new Date(now.getTime() - days * DAY_MS)

/**
 * Sends the one reminder to every account due for it, oldest first, at most `limit` per run.
 * Each account is claimed (its reminder date set) before its email goes out, so overlapping runs
 * never send two; a send that fails is counted and not retried.
 */
export async function sendVerifyReminders(
  db: Db,
  now: Date,
  send: (target: ReminderTarget) => Promise<void>,
  { limit = MAX_REMINDERS_PER_RUN }: { limit?: number } = {},
): Promise<{ reminded: number; failed: number }> {
  const due = db
    .select({ id: user.id })
    .from(user)
    .where(and(neverInside, isNull(user.verifyReminderSentAt), lte(user.createdAt, daysBefore(now, REMIND_AFTER_DAYS))))
    .orderBy(asc(user.createdAt))
    .limit(limit)
  const claimed = await db
    .update(user)
    .set({ verifyReminderSentAt: now })
    .where(and(inArray(user.id, due), isNull(user.verifyReminderSentAt)))
    .returning({ id: user.id, email: user.email, locale: user.locale, createdAt: user.createdAt })
  claimed.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())

  let reminded = 0
  let failed = 0
  for (const t of claimed) {
    try {
      await send({ id: t.id, email: t.email, locale: t.locale === 'fr' ? 'fr' : 'en' })
      reminded++
    } catch (error) {
      failed++
      console.error('[unverified] reminder email failed', { userId: t.id, error })
    }
  }
  return { reminded, failed }
}

/**
 * Deletes accounts still never used 30 days after sign-up, reminded at least 7 days ago, at most
 * `limit` per run. Rows that belong to the account (sessions, sign-in methods, tokens) go with it.
 * An account something else still points at (an admin audit row, say) is skipped, never forced.
 */
export async function deleteStaleUnverified(
  db: Db,
  now: Date,
  { limit = MAX_DELETES_PER_RUN }: { limit?: number } = {},
): Promise<{ deleted: number; skipped: number }> {
  const stale = await db
    .select({ id: user.id })
    .from(user)
    .where(
      and(
        neverInside,
        lte(user.createdAt, daysBefore(now, DELETE_AFTER_DAYS)),
        lte(user.verifyReminderSentAt, daysBefore(now, REMINDER_LINK_DAYS)),
      ),
    )
    .orderBy(asc(user.createdAt))
    .limit(limit)

  let deleted = 0
  let skipped = 0
  for (const { id } of stale) {
    try {
      // The conditions are checked again, so an account confirmed since the select is kept.
      const gone = await db.delete(user).where(and(eq(user.id, id), neverInside)).returning({ id: user.id })
      deleted += gone.length
    } catch (error) {
      if (!isForeignKeyViolation(error)) throw error
      skipped++
    }
  }
  return { deleted, skipped }
}

/** A fresh email confirmation link (the same kind Better Auth sends at sign-up), valid 7 days. */
async function confirmationLink(email: string): Promise<string> {
  const [{ getAuth, resolveAppOrigin }, { createEmailVerificationToken }] = await Promise.all([
    import('@/server/auth/auth'),
    import('better-auth/api'),
  ])
  const { secret } = await getAuth().$context
  const token = await createEmailVerificationToken(secret, email, undefined, REMINDER_LINK_DAYS * 86_400)
  const params = new URLSearchParams({ token, callbackURL: '/dashboard' })
  return `${resolveAppOrigin()}/api/auth/verify-email?${params.toString()}`
}

async function sendReminderEmail(target: ReminderTarget): Promise<void> {
  const [{ sendEmail }, { emailSubject }, { VerifyReminderEmail }, { whatsAppVerificationEnabled }] = await Promise.all([
    import('@/server/email/send'),
    import('@/server/email/templates/verify-email'),
    import('@/server/email/templates/verify-reminder'),
    import('@/server/whatsapp/config'),
  ])
  await sendEmail({
    to: target.email,
    subject: emailSubject('verifyReminder', target.locale),
    kind: 'verifyReminder',
    react: VerifyReminderEmail({
      url: await confirmationLink(target.email),
      locale: target.locale,
      whatsapp: whatsAppVerificationEnabled(),
    }),
  })
}

export type UnverifiedRun = { reminded: number; failed: number; deleted: number; skipped: number }

/** The daily run's part: reminders first, then the cleanup. Counts only are recorded, no addresses. */
export async function runUnverifiedHousekeeping(now: Date = new Date(), db: Db = defaultDb): Promise<UnverifiedRun> {
  const { recordOpsEvent } = await import('@/server/ops/events')
  const reminders = await sendVerifyReminders(db, now, sendReminderEmail)
  const cleanup = await deleteStaleUnverified(db, now)
  const run = { ...reminders, ...cleanup }
  await recordOpsEvent(db, { kind: 'cron_unverified', ok: reminders.failed === 0, detail: run })
  return run
}
