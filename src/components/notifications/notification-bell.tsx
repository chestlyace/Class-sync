'use client'

import { Bell } from 'lucide-react'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, useTransition } from 'react'
import { inboxSummaryAction, markAllReadAction } from '@/app/(app)/notifications/actions'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import type { InboxEntry } from './types'
import { useOpenNotification } from './use-open-notification'

const iconButton =
  'relative flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50'

/** The unread count on the bell: a number, never a dot. */
function Count({ unread }: { unread: number }) {
  if (unread <= 0) return null
  return (
    <span
      aria-hidden="true"
      className="absolute -top-0.5 -right-0.5 min-w-5 rounded-full bg-primary px-1 text-center font-mono text-[11px] leading-5 font-semibold text-primary-foreground"
    >
      {unread > 99 ? '99+' : unread}
    </span>
  )
}

/**
 * The inbox bell in the nav. From `sm` up it opens the latest items in a menu; on phones it is a
 * plain link to /notifications, where a menu would be cramped.
 */
export function NotificationBell(props: { unread: number; entries: InboxEntry[] }) {
  const t = useTranslations('notifications')
  const { open } = useOpenNotification()
  const [marking, startMarking] = useTransition()
  // The layout renders the first values; it doesn't re-render on client navigation, so the bell
  // fetches its own on each page change and when its menu opens.
  const [summary, setSummary] = useState(props)
  // New values from the server (a full render after an action revalidated the layout) win.
  const [fromServer, setFromServer] = useState(props)
  if (props.unread !== fromServer.unread || props.entries !== fromServer.entries) {
    setFromServer(props)
    setSummary(props)
  }
  const refresh = useCallback(async () => {
    try {
      const result = await inboxSummaryAction()
      if (result.ok) setSummary(result.data)
    } catch {
      // Keep what is shown; the next navigation tries again.
    }
  }, [])
  const pathname = usePathname()
  const firstPath = useRef(pathname)
  useEffect(() => {
    if (pathname === firstPath.current) return
    firstPath.current = pathname
    void refresh()
  }, [pathname, refresh])
  const { unread, entries } = summary
  const label = unread > 0 ? t('bellUnread', { count: unread }) : t('bell')
  return (
    <>
      <Link href="/notifications" aria-label={label} className={cn(iconButton, 'sm:hidden')}>
        <Bell aria-hidden="true" className="size-5" />
        <Count unread={unread} />
      </Link>
      <DropdownMenu modal={false} onOpenChange={(isOpen) => isOpen && void refresh()}>
        <DropdownMenuTrigger asChild>
          <button type="button" aria-label={label} className={cn(iconButton, 'max-sm:hidden')}>
            <Bell aria-hidden="true" className="size-5" />
            <Count unread={unread} />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-80 p-0">
          <div className="flex items-center justify-between gap-2 px-3 py-2">
            <DropdownMenuLabel className="p-0 text-sm font-semibold">{t('title')}</DropdownMenuLabel>
            {unread > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                pending={marking}
                onClick={() =>
                  startMarking(async () => {
                    try {
                      await markAllReadAction()
                    } catch {
                      // Nothing changes; the count stays as it was.
                    }
                    await refresh()
                  })
                }
              >
                {t('markAllRead')}
              </Button>
            )}
          </div>
          <DropdownMenuSeparator className="m-0" />
          {entries.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">{t('empty')}</p>
          ) : (
            entries.map((entry) => (
              <DropdownMenuItem
                key={entry.id}
                className="flex flex-col items-stretch gap-0.5 rounded-none px-3 py-2.5"
                onSelect={() => open(entry)}
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className={cn('min-w-0 truncate', entry.unread ? 'font-semibold' : 'font-normal')}>
                    {entry.unread && <span className="sr-only">{t('unread')} </span>}
                    {entry.title}
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">{entry.when}</span>
                </span>
                <span
                  className={cn('line-clamp-2 text-sm', entry.unread ? 'text-foreground' : 'text-muted-foreground')}
                >
                  {entry.body}
                </span>
              </DropdownMenuItem>
            ))
          )}
          <DropdownMenuSeparator className="m-0" />
          <DropdownMenuItem asChild className="justify-center rounded-none py-2.5 font-medium">
            <Link href="/notifications">{t('seeAll')}</Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  )
}
