'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { inboxUnreadAction } from '@/app/(app)/notifications/actions'

/**
 * The Inbox count. The layout renders the first value but doesn't re-render on client navigation,
 * so the count is fetched again on each page change; a new value from the server still wins.
 */
export function useInboxUnread(initial: number): number {
  const [unread, setUnread] = useState(initial)
  const [fromServer, setFromServer] = useState(initial)
  if (initial !== fromServer) {
    setFromServer(initial)
    setUnread(initial)
  }
  const pathname = usePathname()
  const firstPath = useRef(pathname)
  useEffect(() => {
    if (pathname === firstPath.current) return
    firstPath.current = pathname
    let live = true
    inboxUnreadAction().then(
      (result) => live && result.ok && setUnread(result.data),
      () => {}, // keep what is shown; the next navigation tries again
    )
    return () => {
      live = false
    }
  }, [pathname])
  return unread
}
