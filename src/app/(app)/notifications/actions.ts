'use server'

import { revalidatePath } from 'next/cache'
import { toActionResult, type ActionResult } from '@/lib/action-result'
import { getCtx } from '@/server/auth/session'
import { AppError } from '@/server/core/errors'
import { markAllRead, markRead } from '@/server/notifications/service'

/** Marks one of my inbox items read; the nav's count refreshes. */
export async function markReadAction(id: string): Promise<ActionResult<null>> {
  return toActionResult(async () => {
    if (typeof id !== 'string') throw new AppError('VALIDATION', 'Invalid input', { fields: ['id'] })
    await markRead(await getCtx(), id)
    revalidatePath('/', 'layout')
    return null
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
