import { runUnverifiedHousekeeping, type UnverifiedRun } from '@/server/accounts/unverified'
import { runDueReminders } from '@/server/assignments/reminders'
import { now } from '@/server/core/clock'
import { pruneUnusedFilesDefault } from '@/server/files/default-db'
import { pruneRateLimits } from '@/server/lib/rate-limit'
import { pruneUnusedOauthClients } from '@/server/mcp/prune'
import { pruneNotifications } from '@/server/notifications/service'
import { pruneOpsEvents, recordOpsEventDefault } from '@/server/ops/events'
import { enqueueTodayDefault } from '@/server/schedule/default-db'

// The two daily runs, called by the cron routes (Vercel Cron) and by the pg-boss schedules (Heroku).

export type RemindersRun =
  | {
      ok: true
      assignments: number
      reminded: number
      oauthClientsPruned: number | null
      rateLimitsPruned: number | null
      opsEventsPruned: number | null
      notificationsPruned: number | null
      unverified: UnverifiedRun | null
      filesPruned: number | null
    }
  | { ok: false }

/** One housekeeping step: a failure is logged and never stops the others. */
async function housekeep<T>(what: string, step: () => Promise<T>): Promise<T | null> {
  try {
    return await step()
  } catch (error) {
    console.error(`[cron/reminders] ${what} failed`, error)
    return null
  }
}

async function sendReminders(): Promise<{ assignments: number; reminded: number } | null> {
  try {
    const { assignments, reminded } = await runDueReminders()
    await recordOpsEventDefault({ kind: 'cron_reminders', ok: true, detail: { assignments, reminded } })
    return { assignments, reminded }
  } catch (error) {
    console.error('[cron/reminders] run failed', error)
    await recordOpsEventDefault({ kind: 'cron_reminders', ok: false, detail: { error: 'run failed' } })
    return null
  }
}

/**
 * 06:00 UTC: assignment reminders first, so slow housekeeping never delays them, then the housekeeping,
 * which runs even when the reminders failed.
 */
export async function runRemindersDaily(): Promise<RemindersRun> {
  const reminders = await sendReminders()
  const oauthClientsPruned = await housekeep('pruning unused OAuth clients', () => pruneUnusedOauthClients())
  const rateLimitsPruned = await housekeep('pruning rate limit counters', () => pruneRateLimits())
  const opsEventsPruned = await housekeep('pruning ops events', () => pruneOpsEvents())
  const notificationsPruned = await housekeep('pruning old inbox items', () => pruneNotifications())
  // One "confirm your account" reminder, then deletion of accounts never used a month after sign-up.
  const unverified = await housekeep('unverified accounts run', () => runUnverifiedHousekeeping(now()))
  // Replaced or never used uploads.
  const filesPruned = await housekeep('removing unused files', () => pruneUnusedFilesDefault())
  if (!reminders) return { ok: false }
  return {
    ok: true,
    ...reminders,
    oauthClientsPruned,
    rateLimitsPruned,
    opsEventsPruned,
    notificationsPruned,
    unverified,
    filesPruned,
  }
}

/** 03:00 UTC: queues today's class reminders and missed-check notices. */
export async function runScheduleDaily(): Promise<{ ok: true; sittings: number } | { ok: false }> {
  try {
    const { sittings } = await enqueueTodayDefault(now())
    await recordOpsEventDefault({ kind: 'cron_schedule', ok: true, detail: { sittings } })
    return { ok: true, sittings }
  } catch (error) {
    console.error('[cron/schedule] run failed', error)
    await recordOpsEventDefault({ kind: 'cron_schedule', ok: false, detail: { error: 'run failed' } })
    return { ok: false }
  }
}
