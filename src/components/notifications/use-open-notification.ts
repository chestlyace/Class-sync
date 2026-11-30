'use client'

import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import { markReadAction } from '@/app/(app)/notifications/actions'
import type { InboxEntry } from './types'

/**
 * Opens an inbox item: marks it read first when it is unread (so the count is right on the next
 * page), then goes to its page. A failed mark, even a network error or an action missing after a
 * release, never blocks the navigation.
 */
export function useOpenNotification(): { open: (entry: InboxEntry) => void; pending: boolean } {
  const router = useRouter()
  const [pending, start] = useTransition()
  const open = (entry: InboxEntry) =>
    start(async () => {
      try {
        if (entry.unread) await markReadAction(entry.id)
      } catch {
        // Best effort: the item stays unread, the page still opens.
      }
      router.push(entry.url)
    })
  return { open, pending }
}
