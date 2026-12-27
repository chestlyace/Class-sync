import { ArrowRight, ClipboardCheck } from 'lucide-react'
import { getLocale, getTranslations } from 'next-intl/server'
import { cookies } from 'next/headers'
import Link from 'next/link'
import { ErrorState } from '@/components/error-state'
import { Eyebrow, PageHeader, Panel } from '@/components/page-header'
import { RefreshAt } from '@/components/refresh-at'
import { RowFigure, RowLink, Rows } from '@/components/rows'
import { buttonVariants } from '@/components/ui/button'
import { DEFAULT_LOCALE, isLocale } from '@/i18n/locale'
import { listMyAssignments } from '@/server/assignments/student'
import { firstName } from '@/lib/person-name'
import { listOpenCheckIns } from '@/server/attendance/check-in'
import { getAttendanceGrid } from '@/server/attendance/reports'
import { getSessionUser } from '@/server/auth/session'
import { myDelegateClassIds } from '@/server/classes/delegates'
import { listMyClasses } from '@/server/classes/service'
import { now as clockNow } from '@/server/core/clock'
import { config } from '@/server/core/config'
import type { Locale } from '@/server/core/context'
import { isVerificationPending } from '@/server/core/guards'
import { listLecturerCourses, listStudentCourses, type CourseSummary } from '@/server/courses/service'
import { getOnboardingStatus } from '@/server/onboarding/service'
import { localDateOf, weekStartOf } from '@/server/lib/local-time'
import { lecturerWeek, studentWeek, type WeekRow } from '@/server/schedule/views'
import { needsYou } from '@/server/today/needs'
import { newResults } from '@/server/today/results'
import { toOpenCheckInView } from '../check-in/view'
import { formatSessionDate } from '../courses/attendance-format'
import { AssignmentRows } from '../courses/[courseId]/my-assignments'
import { loadPage } from '../load-page'
import { formatTime } from '../schedule/schedule-format'
import { lastSessionFigure, pickLikelyNow, type LastSession } from './attendance-summary'
import { upcomingRows } from './coming-up'
import { orEmptyOnError } from './fallback'
import { NewResults } from './new-results'
import { NeedsList } from './needs-list'
import { NotificationsCard } from './notifications-card'
import { OpenCheckIns } from './open-check-ins'
import { SetupChecklist } from './setup-checklist'
import { SETUP_DISMISSED_COOKIE } from './setup-cookie'
import { ThisWeek } from './this-week'

export async function generateMetadata() {
  const t = await getTranslations('dashboard')
  return { title: t('title') }
}

function intlLocale(locale: Locale): string {
  return locale === 'fr' ? 'fr-FR' : 'en-GB'
}

/** Today: what's next and what needs me. Every course is in Courses, notifications in Inbox. */
export default async function DashboardPage({ searchParams }: PageProps<'/dashboard'>) {
  const user = await getSessionUser()
  if (!user) return null
  const { join } = await searchParams
  const t = await getTranslations('dashboard')
  const joinNotice =
    join === 'not-open' || join === 'ended' || join === 'unavailable' ? (
      <Panel role="status" className="flex items-center text-sm">
        {join === 'not-open' ? t('joinNotOpen') : join === 'ended' ? t('joinEnded') : t('joinUnavailable')}
      </Panel>
    ) : null
  const rawLocale = await getLocale()
  const locale = isLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE
  const isLecturer = user.role === 'lecturer'
  const now = clockNow()
  const today = localDateOf(now, config.timeZone)

  const header = (
    <PageHeader
      eyebrow={new Intl.DateTimeFormat(intlLocale(locale), {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        timeZone: config.timeZone,
      }).format(now)}
      title={t('greeting', { name: firstName(user.name) })}
    />
  )
  // Unverified users get the layout's banner and nothing else.
  if (isVerificationPending(user)) return header
  const setupDismissed = (await cookies()).get(SETUP_DISMISSED_COOKIE)?.value === '1'

  const data = await loadPage(async (ctx) => {
    const [classes, courses, week, openCheckIns, dueSoon, setup] = await Promise.all([
      listMyClasses(ctx),
      isLecturer ? listLecturerCourses(ctx) : listStudentCourses(ctx),
      // Every section but the course list is best effort: if it fails, the page shows without it.
      orEmptyOnError('this week', () => (isLecturer ? lecturerWeek : studentWeek)(ctx, weekStartOf(today))),
      isLecturer ? [] : orEmptyOnError('open check-ins', () => listOpenCheckIns(ctx)),
      isLecturer ? [] : orEmptyOnError('assignments due soon', () => listMyAssignments(ctx, { dueWithinDays: 7 })),
      setupDismissed ? [] : orEmptyOnError('setup checklist', async () => [await getOnboardingStatus(ctx)]),
    ])
    const [needs, grids] = isLecturer
      ? await Promise.all([
          orEmptyOnError('needs you', async () => [await needsYou(ctx, courses)]),
          orEmptyOnError('course attendance', () =>
            Promise.all(courses.map(async (c) => ({ courseId: c.id, ...(await getAttendanceGrid(ctx, c.id)) }))),
          ),
        ])
      : [[], []]
    const [results, delegateOf] = isLecturer
      ? [[], []]
      : await Promise.all([
          orEmptyOnError('new results', () => newResults(ctx, courses)),
          orEmptyOnError('delegate classes', () => myDelegateClassIds(ctx)),
        ])
    return {
      classes,
      courses,
      week,
      openCheckIns: openCheckIns.map(toOpenCheckInView),
      dueSoon,
      setup: setup[0],
      needs: needs[0],
      grids,
      results,
      delegateOf,
    }
  })
  if (!data.ok) return <ErrorState code={data.code} />
  const { classes, courses, week, dueSoon, needs, grids, results, delegateOf } = data.data
  // Students only see classes still ahead: by Friday (or Sunday), earlier days are over.
  const comingUp = isLecturer ? week : upcomingRows(week, now)
  const delegateClasses = classes.filter((c) => delegateOf.includes(c.id))
  // Shown until every step is done, so users who were already set up never see it.
  const setupStatus = data.data.setup
  const setup = setupStatus && !setupStatus.complete ? <SetupChecklist status={setupStatus} /> : null

  if (courses.length === 0) {
    return (
      <>
        {header}
        {joinNotice}
        <NotificationsCard role={user.role} />
        {/* The checklist already says what to do first; the empty panel is for those who hid it. */}
        {setup ?? (
          <Panel className="flex flex-col items-start gap-2">
            <h2 className="text-lg font-semibold">{isLecturer ? t('lecturerEmptyTitle') : t('studentEmptyTitle')}</h2>
            <p className="text-muted-foreground">{isLecturer ? t('lecturerEmptyBody') : t('studentEmptyBody')}</p>
          </Panel>
        )}
      </>
    )
  }

  const studentCount = (course: CourseSummary) => classes.find((c) => c.id === course.classId)?.studentCount
  const lastSessions = new Map(grids.map((g) => [g.courseId, lastSessionFigure(g.sessions, g.rows)]))

  let next: React.ReactNode = null
  if (isLecturer) {
    const left = week.filter(
      (r) => r.occurrence.date === today && r.badge !== 'cancelled' && r.badge !== 'missed' && r.occurrence.endsAt > now,
    )
    const course = left[0] && courses.find((c) => c.id === left[0].occurrence.courseId)
    if (course) {
      next = <UpNext row={left[0]} later={left[1]} course={course} studentCount={studentCount(course)} now={now} />
    } else if (week.length === 0) {
      // No class times this week: guess from last week's check-ins, as before the timetable.
      const likely = pickLikelyNow(
        grids.flatMap((g) => g.sessions.map((s) => ({ courseId: g.courseId, createdAt: s.createdAt }))),
        now,
      )
      const likelyCourse = likely && courses.find((c) => c.id === likely.courseId)
      if (likely && likelyCourse) {
        next = (
          <LikelyNow
            course={likelyCourse}
            studentCount={studentCount(likelyCourse)}
            startedAt={likely.startedAt}
            locale={locale}
          />
        )
      }
    }
  }

  return (
    <>
      {header}
      {joinNotice}
      <NotificationsCard role={user.role} />
      {!isLecturer && <OpenCheckIns initial={data.data.openCheckIns} />}
      <div className="grid items-start gap-9 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-8 empty:hidden">
          {next}
          {needs && <NeedsList items={needs} locale={locale} showCourse />}
          {!isLecturer && (comingUp.length > 0 || dueSoon.length > 0) && (
            <section aria-labelledby="coming-up" className="flex flex-col gap-3.5">
              <h2 id="coming-up" className="text-lg font-semibold">
                {t('comingUp')}
              </h2>
              <ThisWeek rows={comingUp} locale={locale} today={today} />
              {dueSoon.length > 0 && <AssignmentRows items={dueSoon} locale={locale} now={now} showCourse />}
            </section>
          )}
          {!isLecturer && <NewResults results={results} locale={locale} />}
        </div>
        <aside className="flex min-w-0 flex-col gap-8">
          <YourCourses courses={courses} isLecturer={isLecturer} lastSessions={lastSessions} />
          {delegateClasses.length > 0 && (
            <Panel className="flex flex-col gap-1.5">
              <h2 className="font-mono text-xs font-semibold tracking-[0.1em] text-muted-foreground uppercase">
                {t('delegate.title')}
              </h2>
              <p className="text-[14.5px]">
                {t('delegate.body', { classes: delegateClasses.map((c) => c.name).join(', ') })}
              </p>
            </Panel>
          )}
          {setup}
        </aside>
      </div>
    </>
  )
}

/** The lecturer's next class today, from the timetable. */
async function UpNext({
  row,
  later,
  course,
  studentCount,
  now,
}: {
  row: WeekRow
  later: WeekRow | undefined
  course: CourseSummary
  studentCount: number | undefined
  now: Date
}) {
  const t = await getTranslations('dashboard')
  const { occurrence: occ } = row
  const start = formatTime(occ.startsAt, config.timeZone)
  const end = formatTime(occ.endsAt, config.timeZone)
  const meta = [
    `${start}–${end}`,
    occ.room,
    course.className,
    studentCount === undefined ? null : t('students', { count: studentCount }),
  ].filter(Boolean)
  return (
    <NextCard
      course={course}
      eyebrow={occ.startsAt <= now ? t('upNext.now', { time: end }) : t('upNext.next', { time: start })}
      meta={meta.join(' · ')}
      later={
        later &&
        t('upNext.later', { course: later.courseTitle, time: formatTime(later.occurrence.startsAt, config.timeZone) })
      }
    >
      {/* Moves on to the next class once this one ends. */}
      <RefreshAt at={occ.endsAt.toISOString()} serverNow={now.toISOString()} />
    </NextCard>
  )
}

/** The class this lecturer probably teaches now, guessed from last week (no class times yet). */
async function LikelyNow({
  course,
  studentCount,
  startedAt,
  locale,
}: {
  course: CourseSummary
  studentCount: number | undefined
  startedAt: Date
  locale: Locale
}) {
  const t = await getTranslations('dashboard')
  const weekday = new Intl.DateTimeFormat(intlLocale(locale), { weekday: 'long', timeZone: config.timeZone }).format(
    startedAt,
  )
  return (
    <NextCard
      course={course}
      eyebrow={t('likelyNow', { weekday, time: formatSessionDate(startedAt, locale, config.timeZone, 'time') })}
      meta={
        studentCount === undefined
          ? `${course.className} · ${course.schoolName}`
          : t('likelyMeta', { className: course.className, schoolName: course.schoolName, count: studentCount })
      }
    />
  )
}

async function NextCard({
  course,
  eyebrow,
  meta,
  later,
  children,
}: {
  course: CourseSummary
  eyebrow: string
  meta: string
  later?: string
  children?: React.ReactNode
}) {
  const t = await getTranslations('dashboard')
  const courseHref = `/courses/${encodeURIComponent(course.id)}`
  return (
    <section
      aria-labelledby="up-next"
      className="flex flex-col gap-3.5 rounded-[28px] border bg-card px-5 py-6 shadow-md sm:px-7"
    >
      {children}
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 id="up-next" className="text-2xl leading-tight font-semibold tracking-[-0.02em] text-balance sm:text-3xl">
        {course.title}
      </h2>
      <p className="text-muted-foreground">{meta}</p>
      {/* Phones: Start check-in first and full width, "Open course" under it. */}
      <div className="mt-1 flex flex-col gap-2 sm:flex-row">
        <Link
          href={`${courseHref}/attendance#new-session`}
          className={buttonVariants({ size: 'lg', className: 'h-12 px-6 text-base' })}
        >
          <ClipboardCheck aria-hidden="true" data-icon="inline-start" />
          {t('startCheckIn')}
        </Link>
        <Link href={courseHref} className={buttonVariants({ variant: 'ghost', size: 'lg', className: 'h-12 px-6 text-base' })}>
          {t('openCourse')}
        </Link>
      </div>
      {later && <p className="mt-1 border-t pt-3.5 text-sm text-muted-foreground">{later}</p>}
    </section>
  )
}

async function YourCourses({
  courses,
  isLecturer,
  lastSessions,
}: {
  courses: CourseSummary[]
  isLecturer: boolean
  lastSessions: Map<string, LastSession | null>
}) {
  const t = await getTranslations('dashboard')
  return (
    <section aria-labelledby="your-courses" className="flex flex-col gap-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="your-courses" className="text-lg font-semibold">
          {t('yourCourses')}
        </h2>
        <Link href="/courses" className="group inline-flex items-center gap-1 font-medium text-primary hover:underline">
          {t('allCourses')}
          <ArrowRight
            aria-hidden="true"
            className="size-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none"
          />
        </Link>
      </div>
      <Rows>
        {courses.map((course) => {
          const last = lastSessions.get(course.id)
          return (
            <RowLink
              key={course.id}
              href={`/courses/${encodeURIComponent(course.id)}`}
              tour="course-card"
              title={course.title}
              meta={isLecturer ? course.className : t('taughtBy', { name: course.lecturerName })}
              side={
                isLecturer && last ? (
                  <RowFigure value={last.attended} total={last.total} caption={t('lastTime')} />
                ) : undefined
              }
            />
          )
        })}
      </Rows>
    </section>
  )
}
