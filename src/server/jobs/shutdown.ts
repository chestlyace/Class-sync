import type { PgBoss } from 'pg-boss'

/** How long running jobs get to finish before pg-boss hands them back to their queue. */
const JOBS_GRACE_MS = 20_000
/** Page requests, and work queued to run after a response, get at least this long, even with no job running. */
const REQUESTS_GRACE_MS = 10_000

/**
 * Heroku sends SIGTERM on every restart and deploy, then kills the process after 30 s. Next.js's own handler
 * exits without waiting for pg-boss, so the Procfile turns it off (NEXT_MANUAL_SIG_HANDLE) and this one must
 * exit. `on`, not `once`: Heroku may send SIGTERM twice, and a second one with no listener kills the process.
 */
export function exitOnSigterm(boss: Pick<PgBoss, 'stop'>): void {
  process.on('SIGTERM', () => {
    const jobs = boss.stop({ graceful: true, timeout: JOBS_GRACE_MS }).catch((error: unknown) => {
      console.error('[jobs] pg-boss did not stop cleanly', error)
    })
    const requests = new Promise((resolve) => setTimeout(resolve, REQUESTS_GRACE_MS))
    void Promise.all([jobs, requests]).then(() => process.exit(143))
  })
}
