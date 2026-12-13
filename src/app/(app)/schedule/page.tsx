import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { getLocale, getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { ErrorState } from '@/components/error-state'
import { PageHeader, Panel } from '@/components/page-header'
import { buttonVariants } from '@/components/ui/button'
import { DEFAULT_LOCALE, isLocale, type Locale } from '@/i18n/locale'
import { now } from '@/server/core/clock'
import { config } from '@/server/core/config'
import { listLecturerCourses, type CourseSummary } from '@/server/courses/service'
import { addDays, localDateOf, weekStartOf } from '@/server/lib/local-time'
import { HIDDEN_CLASSROOM, type ClassroomOption } from '@/lib/classroom-option'
import { classroomOptions } from '@/server/schedule/classroom'
import { listSlots } from '@/server/schedule/timetable'
import { lecturerWeek, needsAnswer, studentWeek, type WeekRow } from '@/server/schedule/views'
import type { Sitting } from '@/server/schedule/occurrences'
import { getSessionUser } from '@/server/auth/session'
import { loadPage } from '../load-page'
import { JoinClass } from './join-class'
import { MakeUpButton, type Classrooms, type CourseOption } from './make-up-form'
import { NeedsAnswerList, RowActions, type NeedsAnswerItem } from './schedule-controls'
import { parseWeekParam } from './schedule-form'
import { formatDay, formatTime, formatWeekRange, weekBounds } from './schedule-format'
import { WeekGrid } from './week-grid'

type ScheduleView = {
  courses: CourseSummary[]
  rows: WeekRow[]
  answers: { sitting: Sitting; courseTitle: string }[]
  /** False only when the week is empty and no course has a weekly class yet. */
  hasSlots: boolean
  classrooms: Classrooms
}

export async function generateMetadata() {
  const t = await getTranslations('schedule')
  return { title: t('title') }
}

export default async function SchedulePage({ searchParams }: PageProps<'/schedule'>) {
  const { week } = await searchParams
  const user = await getSessionUser()
  if (!user) return null
  const t = await getTranslations('schedule')
  const rawLocale = await getLocale()
  const locale = isLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE
  const at = now()
  const today = localDateOf(at, config.timeZone)
  const weekStart = parseWeekParam(week, today) // always a Monday
  const currentWeek = weekStartOf(today)
  const range = formatWeekRange(weekStart, addDays(weekStart, 6), locale)
  const weekLabel =
    weekStart === currentWeek
      ? t('thisWeek', { range })
      : weekStart === addDays(currentWeek, 7)
        ? t('nextWeek', { range })
        : weekStart === addDays(currentWeek, -7)
          ? t('lastWeek', { range })
          : t('otherWeek', weekBounds(weekStart, addDays(weekStart, 6), locale))
  const weekHref = (start: string) => `/schedule?week=${start}`
  const span = (from: Date, to: Date) => `${formatTime(from, config.timeZone)}–${formatTime(to, config.timeZone)}`

  const weekNav = (
    <div className="flex items-center gap-1.5">
      {weekStart !== currentWeek && (
        <Link href={weekHref(currentWeek)} className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
          {t('backToThisWeek')}
        </Link>
      )}
      <Link
        href={weekHref(addDays(weekStart, -7))}
        aria-label={t('previousWeekLabel')}
        title={t('previousWeekLabel')}
        className={buttonVariants({ variant: 'outline', size: 'icon' })}
      >
        <ChevronLeft aria-hidden="true" />
      </Link>
      <Link
        href={weekHref(addDays(weekStart, 7))}
        aria-label={t('followingWeekLabel')}
        title={t('followingWeekLabel')}
        className={buttonVariants({ variant: 'outline', size: 'icon' })}
      >
        <ChevronRight aria-hidden="true" />
      </Link>
    </div>
  )

  if (user.role === 'student') {
    const view = await loadPage((ctx) => studentWeek(ctx, weekStart))
    if (!view.ok) return <ErrorState code={view.code} />
    const rows = view.data
    return (
      <>
        <PageHeader eyebrow={weekLabel} title={t('title')} description={t('studentDescription')} actions={weekNav} />
        {rows.length > 0 ? (
          <WeekGrid
            weekStart={weekStart}
            rows={rows}
            today={today}
            at={at}
            locale={locale}
            card={(row) => ({
              details: row.occurrence.room ?? '',
              actions: row.joinWindow && (
                <JoinClass
                  occurrenceKey={row.occurrence.key}
                  courseTitle={row.courseTitle}
                  window={row.joinWindow}
                  startsAt={row.occurrence.startsAt}
                />
              ),
            })}
          />
        ) : (
          <p className="text-muted-foreground">{t('noClasses')}</p>
        )}
      </>
    )
  }

  const view = await loadPage<ScheduleView>(async (ctx) => {
    const courses = await listLecturerCourses(ctx)
    const [rows, answers] = await Promise.all([lecturerWeek(ctx, weekStart), needsAnswer(ctx)])
    let hasSlots = true
    if (rows.length === 0) {
      const slots = await Promise.all(courses.map((c) => listSlots(ctx, c.id)))
      hasSlots = slots.some((s) => s.length > 0)
    }
    const classrooms = await classroomOptions(ctx, courses.map((c) => c.id))
    return { courses, rows, answers, hasSlots, classrooms }
  })
  if (!view.ok) return <ErrorState code={view.code} />
  const { courses, rows, answers, hasSlots, classrooms } = view.data

  const courseOptions: CourseOption[] = courses.map((c) => ({
    id: c.id,
    title: c.title,
    className: c.className,
    schoolName: c.schoolName,
  }))
  const items: NeedsAnswerItem[] = answers.map(({ sitting, courseTitle }) => {
    const date = formatDay(sitting.date, locale, 'medium')
    return {
      sittingKey: sitting.key,
      courseId: sitting.courseId,
      label: t('needsAnswer.row', { date, time: span(sitting.startsAt, sitting.endsAt), course: courseTitle }),
      replacesLabel: t('makeUp.replaces', { course: courseTitle, date }),
      makeUpDefaults: {
        date: today,
        start: formatTime(sitting.startsAt, config.timeZone),
        end: formatTime(sitting.endsAt, config.timeZone),
        room: sitting.occurrences[0]?.room ?? '',
      },
    }
  })

  return (
    <>
      <PageHeader
        eyebrow={weekLabel}
        title={t('title')}
        description={t('description')}
        actions={
          <>
            {weekNav}
            {courses.length > 0 && <MakeUpButton courses={courseOptions} today={today} classrooms={classrooms} />}
          </>
        }
      />

      {rows.length > 0 ? (
        <WeekGrid
          weekStart={weekStart}
          rows={rows}
          today={today}
          at={at}
          locale={locale}
          card={(row) => ({
            // The room as the lecturer typed it (e.g. "B4"), with no label.
            details: [row.className, row.occurrence.room].filter(Boolean).join(' · '),
            actions: (
              <ClassActions
                row={row}
                locale={locale}
                at={at}
                span={span}
                classroom={classrooms[row.occurrence.courseId] ?? HIDDEN_CLASSROOM}
              />
            ),
          })}
        />
      ) : hasSlots ? (
        <p className="text-muted-foreground">{t('noClasses')}</p>
      ) : (
        <Panel className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="text-lg font-semibold tracking-tight">{t('empty.title')}</h2>
            <p className="text-muted-foreground">{courses.length > 0 ? t('empty.body') : t('empty.noCourses')}</p>
          </div>
          {courses.length > 0 && (
            <ul className="flex flex-col gap-2">
              {courses.map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/courses/${encodeURIComponent(c.id)}/timetable`}
                    className="inline-flex items-center gap-1.5 font-medium text-primary underline-offset-4 hover:underline"
                  >
                    {t('empty.courseLink', { course: c.title, className: c.className })}
                    <ArrowRight aria-hidden="true" className="size-4" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}

      <NeedsAnswerList items={items} classrooms={classrooms} />
    </>
  )
}

function ClassActions({
  row,
  locale,
  at,
  span,
  classroom,
}: {
  row: WeekRow
  locale: Locale
  at: Date
  span: (from: Date, to: Date) => string
  classroom: ClassroomOption
}) {
  const { occurrence: occ } = row
  const time = span(occ.startsAt, occ.endsAt)
  const future = occ.startsAt.getTime() > at.getTime()
  const cancelled = row.badge === 'cancelled'
  return (
    <RowActions
      occurrenceKey={occ.key}
      sittingKey={row.sittingKey}
      canOpenCheckIn={row.canOpenCheckIn}
      canCancel={future && occ.status === null}
      canUndo={future && cancelled}
      courseTitle={row.courseTitle}
      when={`${formatDay(occ.date, locale, 'medium')} · ${time}`}
      makeUpDefaults={{
        date: occ.date,
        start: formatTime(occ.startsAt, config.timeZone),
        end: formatTime(occ.endsAt, config.timeZone),
        room: occ.room ?? '',
      }}
      classroom={classroom}
    />
  )
}
