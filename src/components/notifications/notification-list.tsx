'use client'

import {
  Bell,
  BookOpenText,
  CalendarClock,
  ClipboardCheck,
  ListChecks,
  NotebookPen,
  UserPlus,
  type LucideIcon,
} from 'lucide-react'
import Link from 'next/link'
import type { MouseEvent } from 'react'
import { cn } from '@/lib/utils'
import type { PushKind } from '@/server/push/payload'
import type { InboxEntry } from './types'
import { useOpenNotification } from './use-open-notification'

const ICONS: Record<PushKind, LucideIcon> = {
  checkInOpened: ClipboardCheck,
  checkOutOpened: ClipboardCheck,
  testStarted: ListChecks,
  testResultsReleased: ListChecks,
  notesAdded: BookOpenText,
  topicReleased: BookOpenText,
  assignmentPublished: NotebookPen,
  assignmentReminder: NotebookPen,
  gradesReleased: NotebookPen,
  colleagueJoinedClass: UserPlus,
  classSoonLecturer: CalendarClock,
  classSoon: CalendarClock,
  classCancelled: CalendarClock,
  classReinstated: CalendarClock,
  classMoved: CalendarClock,
  classWentOnline: CalendarClock,
  classWentOnCampus: CalendarClock,
  classMakeUp: CalendarClock,
  classMissedQuestion: CalendarClock,
  timetableChanged: CalendarClock,
  test: Bell,
}

/** The list on /notifications. Each item is a real link; an unread one is marked read on the way. */
export function NotificationList({
  entries,
  unreadLabel,
  newLabel,
}: {
  entries: InboxEntry[]
  unreadLabel: string
  /** The visible badge on an unread item. */
  newLabel: string
}) {
  const { open } = useOpenNotification()
  const onClick = (entry: InboxEntry) => (e: MouseEvent<HTMLAnchorElement>) => {
    // Modified clicks (new tab, etc.) keep the browser's own behaviour.
    if (!entry.unread || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
    e.preventDefault()
    open(entry)
  }
  return (
    <ul className="flex flex-col divide-y overflow-hidden rounded-[20px] border bg-card">
      {entries.map((entry) => {
        const Icon = ICONS[entry.kind] ?? Bell
        return (
          <li key={entry.id}>
            <Link
              href={entry.url}
              onClick={onClick(entry)}
              className="flex items-start gap-3.5 px-4 py-3.5 outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 sm:px-5"
            >
              <span
                aria-hidden="true"
                className={cn(
                  'mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-muted-foreground',
                  entry.unread && 'bg-primary/10 text-primary',
                )}
              >
                <Icon className="size-4" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className={cn('min-w-0 break-words', entry.unread ? 'font-semibold' : 'font-medium')}>
                  {entry.unread && <span className="sr-only">{unreadLabel} </span>}
                  {entry.title}
                </span>
                <span className={cn('text-sm', entry.unread ? 'text-foreground' : 'text-muted-foreground')}>
                  {entry.body}
                </span>
                <span className="text-xs text-muted-foreground">{entry.when}</span>
              </span>
              {entry.unread && (
                <span
                  aria-hidden="true"
                  className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary"
                >
                  {newLabel}
                </span>
              )}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
