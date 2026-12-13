'use server'

import { revalidatePath } from 'next/cache'
import { toActionResult, type ActionResult } from '@/lib/action-result'
import { getCtx } from '@/server/auth/session'
import { AppError } from '@/server/core/errors'
import { markAllRead, markRead, unreadCount } from '@/server/notifications/service'

/**
 * Marks one of my inbox items read. No revalidation: the caller is about to open the item's page,
 * and the nav fetches its own count on that navigation (`inboxUnreadAction`).
 */
export async function markReadAction(id: string): Promise<ActionResult<null>> {
  return toActionResult(async () => {
    if (typeof id !== 'string') throw new AppError('VALIDATION', 'Invalid input', { fields: ['id'] })
    await markRead(await getCtx(), id)
    return null
  })
}

/**
 * My unread count for the Inbox place in the nav, fetched again on each client navigation (the
 * layout that first rendered it doesn't re-render then).
 */
export async function inboxUnreadAction(): Promise<ActionResult<number>> {
  return toActionResult(async () => unreadCount(await getCtx()))
}

/** Marks all my inbox items read. */
export async function markAllReadAction(): Promise<ActionResult<null>> {
  return toActionResult(async () => {
    await markAllRead(await getCtx())
    revalidatePath('/', 'layout')
    return null
  })
}
