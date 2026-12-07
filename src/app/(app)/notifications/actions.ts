'use server'

import { revalidatePath } from 'next/cache'
import { toActionResult, type ActionResult } from '@/lib/action-result'
import { getCtx } from '@/server/auth/session'
import { AppError } from '@/server/core/errors'
import type { InboxEntry } from '@/components/notifications/types'
import { listNotifications, markAllRead, markRead, unreadCount } from '@/server/notifications/service'
import { NAV_INBOX_ITEMS, toEntries } from './entries'

/**
 * Marks one of my inbox items read. No revalidation: the caller is about to open the item's page,
 * and the bell fetches its own count on that navigation (`inboxSummaryAction`).
 */
export async function markReadAction(id: string): Promise<ActionResult<null>> {
  return toActionResult(async () => {
    if (typeof id !== 'string') throw new AppError('VALIDATION', 'Invalid input', { fields: ['id'] })
    await markRead(await getCtx(), id)
    return null
  })
}

/**
 * The bell's count and latest items, fetched again on each client navigation and when its menu
 * opens (the layout that first rendered them doesn't re-render on client navigation).
 */
export async function inboxSummaryAction(): Promise<ActionResult<{ unread: number; entries: InboxEntry[] }>> {
  return toActionResult(async () => {
    const ctx = await getCtx()
    const [unread, latest] = await Promise.all([unreadCount(ctx), listNotifications(ctx, { limit: NAV_INBOX_ITEMS })])
    return { unread, entries: toEntries(latest.items, ctx.user.locale) }
  })
}

/** Marks all my inbox items read. */
export async function markAllReadAction(): Promise<ActionResult<null>> {
  return toActionResult(async () => {
    await markAllRead(await getCtx())
    revalidatePath('/', 'layout')
    return null
  })
}
