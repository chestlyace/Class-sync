import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const steps = vi.hoisted(() => ({
  runDueReminders: vi.fn(),
  pruneUnusedOauthClients: vi.fn(),
  pruneRateLimits: vi.fn(),
  pruneNotifications: vi.fn(),
  runUnverifiedHousekeeping: vi.fn(),
  pruneUnusedFilesDefault: vi.fn(),
  pruneOpsEvents: vi.fn(),
  recordOpsEventDefault: vi.fn(),
}))
vi.mock('@/server/assignments/reminders', () => ({ runDueReminders: steps.runDueReminders }))
vi.mock('@/server/mcp/prune', () => ({ pruneUnusedOauthClients: steps.pruneUnusedOauthClients }))
vi.mock('@/server/lib/rate-limit', () => ({ pruneRateLimits: steps.pruneRateLimits }))
vi.mock('@/server/notifications/service', () => ({ pruneNotifications: steps.pruneNotifications }))
vi.mock('@/server/accounts/unverified', () => ({ runUnverifiedHousekeeping: steps.runUnverifiedHousekeeping }))
vi.mock('@/server/files/default-db', () => ({ pruneUnusedFilesDefault: steps.pruneUnusedFilesDefault }))
vi.mock('@/server/ops/events', () => ({
  pruneOpsEvents: steps.pruneOpsEvents,
  recordOpsEventDefault: steps.recordOpsEventDefault,
}))
vi.mock('@/server/schedule/default-db', () => ({ enqueueTodayDefault: vi.fn() }))

import { runRemindersDaily } from './daily'

describe('runRemindersDaily', () => {
  beforeEach(() => {
    for (const step of Object.values(steps)) step.mockReset().mockResolvedValue(0)
    steps.runDueReminders.mockResolvedValue({ assignments: 2, reminded: 5 })
  })
  afterEach(() => vi.restoreAllMocks())

  it('sends the reminders before a slow housekeeping step', async () => {
    let finish!: (n: number) => void
    steps.pruneUnusedOauthClients.mockReturnValue(new Promise<number>((resolve) => (finish = resolve)))
    const run = runRemindersDaily()
    await vi.waitFor(() => expect(steps.pruneUnusedOauthClients).toHaveBeenCalled())
    // Housekeeping is still stuck on its first step: the reminders are out and recorded.
    expect(steps.runDueReminders).toHaveBeenCalledOnce()
    expect(steps.recordOpsEventDefault).toHaveBeenCalledWith({
      kind: 'cron_reminders',
      ok: true,
      detail: { assignments: 2, reminded: 5 },
    })
    finish(1)
    await expect(run).resolves.toMatchObject({ ok: true, reminded: 5, oauthClientsPruned: 1 })
  })

  it('still does the housekeeping when the reminders fail, and reports the failure so the job is retried', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    steps.runDueReminders.mockRejectedValue(new Error('db down'))
    await expect(runRemindersDaily()).resolves.toEqual({ ok: false })
    expect(steps.pruneUnusedFilesDefault).toHaveBeenCalledOnce()
  })

  it('counts the unused files removed, and survives a failed clean-up', async () => {
    steps.pruneUnusedFilesDefault.mockResolvedValue(4)
    await expect(runRemindersDaily()).resolves.toMatchObject({ ok: true, filesPruned: 4 })
    vi.spyOn(console, 'error').mockImplementation(() => {})
    steps.pruneUnusedFilesDefault.mockRejectedValue(new Error('db down'))
    await expect(runRemindersDaily()).resolves.toMatchObject({ ok: true, reminded: 5, filesPruned: null })
  })
})
