'use client'

import { BookOpen, CalendarDays, House, Inbox, type LucideIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useLayoutEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import type { Role } from '@/server/core/context'
import { useInboxUnread } from './use-inbox-unread'

type Place = { key: string; href: string; label: string; icon: LucideIcon; match: RegExp }

function usePlaces(role: Role): Place[] {
  const t = useTranslations('nav')
  const places: Place[] = [
    { key: 'today', href: '/dashboard', label: t('today'), icon: House, match: /^\/dashboard(\/|$)/ },
    { key: 'courses', href: '/courses', label: t('courses'), icon: BookOpen, match: /^\/(courses|classes|assignments)(\/|$)/ },
  ]
  // Students get Schedule once it has a student week; today the page is the lecturer's.
  if (role === 'lecturer') {
    places.push({ key: 'schedule', href: '/schedule', label: t('schedule'), icon: CalendarDays, match: /^\/schedule(\/|$)/ })
  }
  places.push({ key: 'inbox', href: '/notifications', label: t('inbox'), icon: Inbox, match: /^\/notifications(\/|$)/ })
  return places
}

function Count({ unread, className }: { unread: number; className?: string }) {
  if (unread <= 0) return null
  return (
    <span
      aria-hidden="true"
      className={cn(
        'min-w-5 rounded-full bg-primary px-1.5 text-center font-mono text-[11px] leading-5 font-semibold text-primary-foreground tabular-nums',
        className,
      )}
    >
      {unread > 99 ? '99+' : unread}
    </span>
  )
}

/** A pill behind the current place that slides to the next one; no slide when motion is reduced. */
export function useIndicator<T extends HTMLElement = HTMLUListElement>(current: string | undefined) {
  const list = useRef<T>(null)
  const [box, setBox] = useState<{ x: number; w: number } | null>(null)
  useLayoutEffect(() => {
    const measure = () => {
      const el = current ? list.current?.querySelector<HTMLElement>(`[data-place="${current}"]`) : null
      setBox(el ? { x: el.offsetLeft, w: el.offsetWidth } : null)
    }
    measure()
    window.addEventListener('resize', measure)
    document.fonts?.ready.then(measure)
    return () => window.removeEventListener('resize', measure)
  }, [current])
  const indicator = (
    <span
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-y-0 left-0 rounded-full bg-accent transition-[transform,width,opacity] duration-300 ease-(--ease-site) motion-reduce:transition-none',
        !box && 'opacity-0',
      )}
      style={box ? { transform: `translateX(${box.x}px)`, width: box.w } : undefined}
    />
  )
  return { list, indicator }
}

function label(place: Place, unread: number, t: ReturnType<typeof useTranslations>) {
  return place.key === 'inbox' && unread > 0 ? t('inboxUnread', { count: unread }) : undefined
}

/** The places in the top pill (tablet and up). */
export function TopPlaces({ role, unread: initialUnread }: { role: Role; unread: number }) {
  const t = useTranslations('nav')
  const pathname = usePathname()
  const places = usePlaces(role)
  const unread = useInboxUnread(initialUnread)
  const current = places.find((p) => p.match.test(pathname))?.key
  const { list, indicator } = useIndicator(current)
  return (
    <ul ref={list} data-tour="nav" className="relative hidden items-center gap-0.5 md:flex">
      {indicator}
      {places.map((place) => {
        const Icon = place.icon
        return (
          <li key={place.key} data-place={place.key} className="relative">
            <Link
              href={place.href}
              aria-current={place.key === current ? 'page' : undefined}
              aria-label={label(place, unread, t)}
              className="inline-flex h-10 items-center gap-2 rounded-full px-3.5 text-[14.5px] font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=page]:text-foreground lg:px-4"
            >
              <Icon aria-hidden="true" className="size-4" />
              {place.label}
              {place.key === 'inbox' && <Count unread={unread} />}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

/** The same places in the floating bottom pill on phones. */
export function BottomPlaces({ role, unread: initialUnread, label: navLabel }: { role: Role; unread: number; label: string }) {
  const t = useTranslations('nav')
  const pathname = usePathname()
  const places = usePlaces(role)
  const unread = useInboxUnread(initialUnread)
  const current = places.find((p) => p.match.test(pathname))?.key
  const { list, indicator } = useIndicator(current)
  return (
    <nav
      aria-label={navLabel}
      data-tour="nav"
      className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-md rounded-full border bg-popover/95 p-1.5 shadow-md backdrop-blur md:hidden"
    >
      <ul ref={list} className="relative flex items-stretch gap-1">
        {indicator}
        {places.map((place) => {
          const Icon = place.icon
          return (
            <li key={place.key} data-place={place.key} className="relative flex-1">
              <Link
                href={place.href}
                aria-current={place.key === current ? 'page' : undefined}
                aria-label={label(place, unread, t)}
                className="relative flex min-h-13 flex-col items-center justify-center gap-0.5 rounded-full px-2 text-[11.5px] font-medium text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=page]:text-foreground"
              >
                <Icon aria-hidden="true" className="size-5" />
                {place.label}
                {place.key === 'inbox' && <Count unread={unread} className="absolute top-1 left-[calc(50%+6px)]" />}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
