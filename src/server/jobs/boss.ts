import { createHash } from 'node:crypto'
import type { PgBoss, Queue } from 'pg-boss'
import { MARKING_TOPIC } from '@/server/assignments/ai/queue'
import { BROADCAST_TOPIC } from '@/server/broadcasts/queue'
import { poolSsl } from '@/server/db/ssl'
import { CLASS_NOTICES_TOPIC } from '@/server/schedule/queue'
import { WHATSAPP_TOPIC } from '@/server/whatsapp/events'

/** pg-boss keeps its tables in this schema of the app's database, apart from the app's own. */
export const BOSS_SCHEMA = 'pgboss'

/** The daily runs (Vercel Cron's two paths in vercel.json). */
export const DAILY_REMINDERS_QUEUE = 'daily-reminders'
export const DAILY_SCHEDULE_QUEUE = 'daily-schedule'

/**
 * Every queue and how its jobs are retried. A job whose handler throws (a database error) is retried;
 * one still active after `expireInSeconds` (the dyno restarted mid-job) is retried too.
 */
export const QUEUES: Record<string, Omit<Queue, 'name'>> = {
  // Due at a sitting's start or end. Not delivered more than an hour late, like the Vercel queue's retention.
  [CLASS_NOTICES_TOPIC]: { retryLimit: 5, retryDelay: 60, retryBackoff: true, expireInSeconds: 120, retentionSeconds: 3600 },
  // Two deliveries at most (the job stops calling the model on a redelivery of a cut-off run), 50 s budget.
  [MARKING_TOPIC]: { retryLimit: 1, retryDelay: 30, expireInSeconds: 120, retentionSeconds: 86_400 },
  // A run sends for 120 s at most, then queues the next; a retried run only takes rows still pending.
  [BROADCAST_TOPIC]: { retryLimit: 3, retryDelay: 30, expireInSeconds: 300, retentionSeconds: 86_400 },
  // Due when the event happens, or 3 minutes after a start. Not delivered more than an hour late; the
  // dispatcher drops what has gone stale and never sends a student the same event twice.
  [WHATSAPP_TOPIC]: { retryLimit: 5, retryDelay: 60, retryBackoff: true, expireInSeconds: 300, retentionSeconds: 3600 },
  [DAILY_REMINDERS_QUEUE]: { retryLimit: 2, retryDelay: 300, expireInSeconds: 600, retentionSeconds: 6 * 3600 },
  [DAILY_SCHEDULE_QUEUE]: { retryLimit: 2, retryDelay: 300, expireInSeconds: 600, retentionSeconds: 6 * 3600 },
}

/** Creates the queues that are missing and brings the others' settings up to date. */
async function ensureQueues(boss: PgBoss): Promise<void> {
  for (const [name, options] of Object.entries(QUEUES)) {
    if (await boss.getQueue(name)) await boss.updateQueue(name, options)
    else await boss.createQueue(name, options)
  }
}

/**
 * pg-boss emits a worker's failure as a plain copy of the error ({ ...error, message, stack, queue }),
 * which Sentry showed as "[object Object]" (CLASYNC-1H). Rebuild a real Error with the same message and
 * stack, so the report names what failed and groups by where.
 */
export function asError(error: unknown): Error {
  if (error instanceof Error) return error
  const { message, stack } = (typeof error === 'object' && error !== null ? error : {}) as { message?: unknown; stack?: unknown }
  const rebuilt = new Error(typeof message === 'string' ? message : String(error))
  if (typeof stack === 'string') rebuilt.stack = stack
  return rebuilt
}

// pg (and pg-pool) messages and Node socket codes for a connection the database closed, refused or never answered.
const DROPPED_CONNECTION = /^Connection terminated(?: unexpectedly| due to connection timeout)|^timeout exceeded when trying to connect|^terminating connection due to administrator command/
const DROPPED_CONNECTION_CODES = new Set(['ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'EPIPE', '57P01', '57P02', '57P03'])

/**
 * True for an error that only says the database connection went away: the server closed it or refused a
 * new one, as during a Heroku Postgres restart or maintenance (CLASYNC-1J, with CLASYNC-1K in the same
 * trace), or no connection came free in time while it was away (CLASYNC-1Y, 1Z, 20). pg-boss drops the dead client, reconnects on its next poll and retries the jobs, so one such
 * error is not a failure.
 */
export function isDroppedConnection(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false
  const { message, code } = error as { message?: unknown; code?: unknown }
  if (typeof code === 'string' && DROPPED_CONNECTION_CODES.has(code)) return true
  return typeof message === 'string' && DROPPED_CONNECTION.test(message)
}

/** Dropped connections within this window count towards an outage. */
export const OUTAGE_WINDOW_MS = 5 * 60_000
/** This many dropped connections in the window (pg-boss polls every few seconds) means the database stays down. */
export const OUTAGE_THRESHOLD = 20

/**
 * Builds pg-boss's 'error' listener. A dropped connection is logged as a warning, which stays out of
 * Sentry; once they keep coming (OUTAGE_THRESHOLD within OUTAGE_WINDOW_MS) one error is logged, which
 * reaches Sentry, and the count starts again. Any other error is logged as an error at once.
 */
export function bossErrorReporter(now: () => number = Date.now): (error: unknown) => void {
  let drops: number[] = []
  return (error) => {
    const rebuilt = asError(error)
    if (!isDroppedConnection(error)) {
      console.error('[jobs] pg-boss error', rebuilt)
      return
    }
    const at = now()
    drops = drops.filter((time) => at - time < OUTAGE_WINDOW_MS)
    drops.push(at)
    if (drops.length < OUTAGE_THRESHOLD) {
      console.warn('[jobs] pg-boss lost its database connection; it reconnects on its own', rebuilt.message)
      return
    }
    drops = []
    console.error(
      `[jobs] pg-boss error: the database has stayed unreachable (${OUTAGE_THRESHOLD} dropped connections in ${OUTAGE_WINDOW_MS / 60_000} min)`,
      rebuilt,
    )
  }
}

const globalForBoss = globalThis as typeof globalThis & { __clasyncBoss?: Promise<PgBoss> }

async function create(): Promise<PgBoss> {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) throw new Error('DATABASE_URL is not set')
  const { PgBoss } = await import('pg-boss')
  // A small pool of its own: the app's pool holds 5 and Heroku's Essential-0 plan allows 20 in all.
  const boss = new PgBoss({
    connectionString,
    ssl: poolSsl(connectionString),
    schema: BOSS_SCHEMA,
    max: 3,
    application_name: 'clasync-jobs',
  })
  // Without a listener an 'error' event would crash the process; logged errors also reach Sentry, but a
  // database restart's dropped connections only do when they don't stop (bossErrorReporter).
  boss.on('error', bossErrorReporter())
  await boss.start()
  await ensureQueues(boss)
  return boss
}

/**
 * The started pg-boss instance of this process (created on first use, then shared). A failed start is
 * not kept, so the next call tries again.
 */
export function getBoss(): Promise<PgBoss> {
  const existing = globalForBoss.__clasyncBoss
  if (existing) return existing
  const started = create()
  globalForBoss.__clasyncBoss = started
  started.catch(() => {
    if (globalForBoss.__clasyncBoss === started) globalForBoss.__clasyncBoss = undefined
  })
  return started
}

/** Stops this process's pg-boss instance, if any, and forgets it: the next getBoss() starts afresh. */
export async function resetBoss(): Promise<void> {
  const existing = globalForBoss.__clasyncBoss
  globalForBoss.__clasyncBoss = undefined
  if (!existing) return
  const boss = await existing.catch(() => null)
  await boss?.stop({ graceful: false, close: true }).catch(() => {})
}

/**
 * A job id fixed by `key` (a UUID built from its SHA-256), so sending the same job twice stores it once:
 * pg-boss skips an id it already holds, as Vercel Queues did with an idempotency key.
 */
export function jobIdFor(queue: string, key: string): string {
  const hex = createHash('sha256').update(`${queue}\n${key}`).digest('hex')
  const variant = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16)
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20, 32)}`
}
