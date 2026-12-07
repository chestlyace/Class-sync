'use client'

import Link from 'next/link'
import type { MouseEvent } from 'react'
import { cn } from '@/lib/utils'
import type { InboxEntry } from './types'
import { useOpenNotification } from './use-open-notification'

/** The full list on /notifications. Each item is a real link; an unread one is marked read on the way. */
export function NotificationList({ entries, unreadLabel }: { entries: InboxEntry[]; unreadLabel: string }) {
  const { open } = useOpenNotification()
  const onClick = (entry: InboxEntry) => (e: MouseEvent<HTMLAnchorElement>) => {
    // Modified clicks (new tab, etc.) keep the browser's own behaviour.
    if (!entry.unread || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
    e.preventDefault()
    open(entry)
  }
  return (
    <ul className="flex flex-col divide-y overflow-hidden rounded-3xl border bg-card">
      {entries.map((entry) => (
        <li key={entry.id}>
          <Link
            href={entry.url}
            onClick={onClick(entry)}
            className="flex flex-col gap-0.5 px-4 py-3 outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 sm:px-5"
          >
            <span className="flex items-baseline justify-between gap-3">
              <span className={cn('min-w-0 truncate', entry.unread ? 'font-semibold' : 'font-normal')}>
                {entry.unread && <span className="sr-only">{unreadLabel} </span>}
                {entry.title}
              </span>
              <span className="shrink-0 text-xs text-muted-foreground">{entry.when}</span>
            </span>
            <span className={cn('text-sm', entry.unread ? 'text-foreground' : 'text-muted-foreground')}>
              {entry.body}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
