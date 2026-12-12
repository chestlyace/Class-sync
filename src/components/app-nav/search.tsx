'use client'

import {
  BookOpen,
  CalendarDays,
  House,
  Inbox,
  KeyRound,
  Moon,
  Plus,
  Search as SearchIcon,
  Sun,
  User,
  type LucideIcon,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useTheme } from 'next-themes'
import { useRouter } from 'next/navigation'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { searchCoursesAction, type SearchCourse } from '@/app/(app)/search-actions'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import type { Role } from '@/server/core/context'

type Item = { group: string; title: string; hint?: string; icon: LucideIcon; run: () => void }

/** Lower case without accents, so "algo" finds "Algorithmique" and "ecole" finds "École". */
function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
}

/** The search button in the nav, and the search box it opens (also with Ctrl+K or ⌘K). */
export function Search({ role }: { role: Role }) {
  const t = useTranslations('nav.search')
  const tNav = useTranslations('nav')
  const tNew = useTranslations('nav.newMenu')
  const router = useRouter()
  const { resolvedTheme, setTheme } = useTheme()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [courses, setCourses] = useState<SearchCourse[] | null>(null)
  const listId = useId()
  const list = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen((was) => !was)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    if (!open || courses) return
    searchCoursesAction().then(
      (result) => setCourses(result.ok ? result.data : []),
      () => setCourses([]),
    )
  }, [open, courses])

  const items = useMemo(() => {
    const go = (href: string) => () => router.push(href)
    const all: Item[] = [
      { group: t('goTo'), title: tNav('today'), icon: House, run: go('/dashboard') },
      { group: t('goTo'), title: tNav('courses'), icon: BookOpen, run: go('/courses') },
      ...(role === 'lecturer' ? [{ group: t('goTo'), title: tNav('schedule'), icon: CalendarDays, run: go('/schedule') }] : []),
      { group: t('goTo'), title: tNav('inbox'), icon: Inbox, run: go('/notifications') },
      { group: t('goTo'), title: tNav('accountMenu.account'), icon: User, run: go('/settings') },
      ...(courses ?? []).map((c) => ({
        group: tNav('courses'),
        title: c.title,
        hint: [c.code, c.className].filter(Boolean).join(' · '),
        icon: BookOpen,
        run: go(`/courses/${encodeURIComponent(c.id)}`),
      })),
      ...(role === 'lecturer'
        ? [
            { group: t('actions'), title: t('newCourse'), icon: Plus, run: go('/courses/new') },
            { group: t('actions'), title: t('newClass'), icon: Plus, run: go('/classes/new') },
            { group: t('actions'), title: t('newSchool'), icon: Plus, run: go('/schools/new') },
            { group: t('actions'), title: tNew('joinColleague'), icon: KeyRound, run: go('/join') },
          ]
        : [{ group: t('actions'), title: tNav('joinClass'), icon: KeyRound, run: go('/join') }]),
      resolvedTheme === 'dark'
        ? { group: t('actions'), title: t('lightTheme'), icon: Sun, run: () => setTheme('light') }
        : { group: t('actions'), title: t('darkTheme'), icon: Moon, run: () => setTheme('dark') },
    ]
    const q = fold(query.trim())
    return q ? all.filter((item) => fold(`${item.title} ${item.hint ?? ''}`).includes(q)) : all
  }, [courses, query, resolvedTheme, role, router, setTheme, t, tNav, tNew])

  function changeOpen(next: boolean) {
    setOpen(next)
    if (!next) {
      setQuery('')
      setActive(0)
    }
  }

  function choose(index: number) {
    const item = items[index]
    if (!item) return
    changeOpen(false)
    item.run()
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (items.length === 0) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const next = (active + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
      setActive(next)
      list.current?.querySelector(`[data-index="${next}"]`)?.scrollIntoView({ block: 'nearest' })
    } else if (event.key === 'Enter') {
      event.preventDefault()
      choose(active)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t('open')}
        title={t('open')}
        className="flex size-10 shrink-0 items-center justify-center rounded-full border text-foreground transition-colors outline-none hover:border-input focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <SearchIcon aria-hidden="true" className="size-4" />
      </button>
      <Dialog open={open} onOpenChange={changeOpen}>
        <DialogContent
          aria-describedby={undefined}
          className="top-[12vh] max-w-[calc(100%-1.5rem)] translate-y-0 gap-0 overflow-hidden rounded-[22px] border p-0 shadow-xl ring-0 sm:max-w-[620px]"
        >
          <DialogTitle className="sr-only">{t('open')}</DialogTitle>
          <div className="flex items-center gap-3 border-b px-4.5">
            <SearchIcon aria-hidden="true" className="size-4.5 shrink-0 text-muted-foreground" />
            <input
              role="combobox"
              aria-expanded="true"
              aria-controls={listId}
              aria-activedescendant={items[active] ? `${listId}-${active}` : undefined}
              aria-label={t('open')}
              autoComplete="off"
              spellCheck={false}
              placeholder={role === 'lecturer' ? t('placeholderLecturer') : t('placeholderStudent')}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setActive(0)
              }}
              onKeyDown={onKeyDown}
              className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
            />
            <kbd className="rounded-md border px-1.5 font-mono text-[11px] text-muted-foreground">Esc</kbd>
          </div>
          <div ref={list} id={listId} role="listbox" aria-label={t('results')} className="max-h-[52vh] overflow-y-auto p-2">
            {items.length === 0 ? (
              <p className="p-6 text-center text-muted-foreground">{t('empty')}</p>
            ) : (
              items.map((item, index) => {
                const Icon = item.icon
                const heading = index === 0 || items[index - 1].group !== item.group
                return (
                  <div key={`${item.group}-${item.title}-${index}`}>
                    {heading && (
                      <p
                        aria-hidden="true"
                        className="px-2.5 pt-2.5 pb-1.5 font-mono text-[11.5px] font-semibold tracking-[0.1em] text-muted-foreground uppercase"
                      >
                        {item.group}
                      </p>
                    )}
                    <div
                      id={`${listId}-${index}`}
                      role="option"
                      aria-selected={index === active}
                      data-index={index}
                      onMouseMove={() => index !== active && setActive(index)}
                      onClick={() => choose(index)}
                      className={cn('flex cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2', index === active && 'bg-muted')}
                    >
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground">
                        <Icon aria-hidden="true" className="size-4" />
                      </span>
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate text-[14.5px]">{item.title}</span>
                        {item.hint && <span className="truncate text-[12.5px] text-muted-foreground">{item.hint}</span>}
                      </span>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
