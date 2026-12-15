'use client'

import { ChevronRight, ClipboardCheck } from 'lucide-react'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useIndicator } from '@/components/app-nav/places'
import { Eyebrow } from '@/components/page-header'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type Tab = 'overview' | 'attendance' | 'tests' | 'assignments' | 'notes' | 'marks' | 'students' | 'settings'

const STUDENT_TABS: Tab[] = ['overview', 'attendance', 'tests', 'assignments', 'notes', 'marks']
const LECTURER_TABS: Tab[] = [...STUDENT_TABS, 'students', 'settings']
const SEGMENT: Record<Tab, string> = {
  overview: '',
  attendance: 'attendance',
  tests: 'tests',
  assignments: 'assignments',
  notes: 'notes',
  marks: 'performance',
  students: 'students',
  settings: 'settings',
}
/** Pages that show a tab's own content, where the course title is the page heading. */
const TAB_PAGES = new Set(['', ...Object.values(SEGMENT), 'performance/participation'])

function tabOf(rest: string): Tab {
  const first = rest.split('/')[0]
  if (first === 'timetable') return 'settings'
  return (Object.keys(SEGMENT) as Tab[]).find((tab) => SEGMENT[tab] === first) ?? 'overview'
}

type Course = {
  id: string
  title: string
  code: string | null
  semester: number
  classId: string
  className: string
  lecturerName: string
}

export function CourseFrame({
  course,
  lecturer,
  delegate,
  students,
  children,
}: {
  course: Course
  lecturer: boolean
  delegate: boolean
  students: number | null
  children: React.ReactNode
}) {
  const t = useTranslations('courses.frame')
  const tNav = useTranslations('nav')
  const pathname = usePathname()
  const base = `/courses/${encodeURIComponent(course.id)}`
  const rest = pathname.startsWith(base) ? pathname.slice(base.length).replace(/^\/|\/$/g, '') : ''
  const current = tabOf(rest)
  const tabPage = TAB_PAGES.has(rest)
  const { list, indicator } = useIndicator(current)
  const tabs = lecturer ? LECTURER_TABS : STUDENT_TABS

  const meta = [
    course.code,
    t('semester', { n: course.semester }),
    lecturer && students !== null ? t('students', { count: students }) : course.lecturerName,
    delegate ? t('delegate') : null,
  ]
    .filter(Boolean)
    .join(' · ')

  const action =
    lecturer || delegate ? (
      <Link
        href={lecturer ? `${base}/attendance#new-session` : `${base}/attendance`}
        data-tour={lecturer ? 'course-attendance' : 'delegate-attendance'}
        className={buttonVariants({ variant: current === 'overview' || current === 'attendance' ? 'default' : 'outline' })}
      >
        <ClipboardCheck aria-hidden="true" data-icon="inline-start" />
        {lecturer ? tNav('newMenu.startCheckIn') : t('takeAttendance')}
      </Link>
    ) : null

  return (
    <>
      <div className="flex flex-col gap-5">
        <nav aria-label={t('breadcrumb')} className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
          <Link href="/courses" className="hover:text-foreground">
            {tNav('courses')}
          </Link>
          <ChevronRight aria-hidden="true" className="size-3.5" />
          {lecturer ? (
            <Link href={`/classes/${encodeURIComponent(course.classId)}`} className="hover:text-foreground">
              {course.className}
            </Link>
          ) : (
            <span>{course.className}</span>
          )}
          {!tabPage && (
            <>
              <ChevronRight aria-hidden="true" className="size-3.5" />
              <Link href={base} className="hover:text-foreground">
                {course.title}
              </Link>
            </>
          )}
        </nav>
        {tabPage && (
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div className="flex min-w-0 flex-col gap-2">
              <Eyebrow>{meta}</Eyebrow>
              <h1 className="font-display text-5xl leading-[0.95] tracking-[0.01em] break-words sm:text-6xl">{course.title}</h1>
            </div>
            {action}
          </div>
        )}
        {/* Scrolls sideways on phones rather than wrapping. */}
        <nav aria-label={course.title} className="-mx-4 overflow-x-auto border-b px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:px-0">
          <ul ref={list} className="relative flex w-max gap-1">
            {indicator}
            {tabs.map((tab) => (
              <li key={tab} className="relative">
                <Link
                  href={SEGMENT[tab] ? `${base}/${SEGMENT[tab]}` : base}
                  data-place={tab}
                  data-tour={`course-tab-${tab}`}
                  aria-current={tab === current ? 'page' : undefined}
                  className={cn(
                    'flex h-9 items-center rounded-full px-3.5 text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                    tab === current ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {t(`tabs.${tab}`)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      {children}
    </>
  )
}
