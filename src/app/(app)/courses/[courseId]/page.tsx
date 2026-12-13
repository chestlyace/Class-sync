import { ArrowRight, BookOpen, ListChecks, NotebookPen, type LucideIcon } from 'lucide-react'
import { getLocale, getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { ErrorState } from '@/components/error-state'
import { Eyebrow, Panel, SectionHeading } from '@/components/page-header'
import { DEFAULT_LOCALE, isLocale } from '@/i18n/locale'
import { listCourseAssignments } from '@/server/assignments/lecturer'
import { getAttendanceGrid } from '@/server/attendance/reports'
import { config } from '@/server/core/config'
import { getCourse, requireCourseOwner } from '@/server/courses/service'
import { listCourseTests } from '@/server/tests/authoring'
import { listSlots, type SlotView } from '@/server/schedule/timetable'
import { needsYou, type NeedsItem } from '@/server/today/needs'
import { lastSessionFigure, type LastSession } from '../../dashboard/attendance-summary'
import { orEmptyOnError } from '../../dashboard/fallback'
import { NeedsList } from '../../dashboard/needs-list'
import { loadPage } from '../../load-page'
import { formatSessionDate } from '../attendance-format'
import { minutesToTime, weekdayName } from '../../schedule/schedule-format'
import { MyAssignments } from './my-assignments'
import { MyAttendance } from './my-attendance'
import { MyCa } from './my-ca'
import { MyNotes } from './my-notes'
import { MyTests } from './my-tests'

/** Counts for the side column; undefined when they couldn't be loaded. */
type Glance = { students: number; sessions: number; last: LastSession | null; tests: number; assignments: number }

type OverviewView =
  | { role: 'lecturer'; slots: SlotView[]; needs: NeedsItem[] | undefined; glance: Glance | undefined }
  | { role: 'student'; lecturerName: string }

export async function generateMetadata() {
  const t = await getTranslations('courses.page')
  return { title: t('eyebrow') }
}

export default async function CourseOverviewPage({ params }: PageProps<'/courses/[courseId]'>) {
  const { courseId } = await params
  const t = await getTranslations('courses.page')
  const view = await loadPage<OverviewView>(async (ctx) => {
    if (ctx.user.role !== 'lecturer') return { role: 'student', lecturerName: (await getCourse(ctx, courseId)).lecturerName }
    const [slots, needs, glance] = await Promise.all([
      listSlots(ctx, courseId),
      // Best effort, as on Today: if it fails, the overview shows without it.
      orEmptyOnError('course needs you', async () => [
        await needsYou(ctx, [await requireCourseOwner(ctx, courseId)]),
      ]),
      orEmptyOnError('course at a glance', async () => {
        const [grid, tests, assignments] = await Promise.all([
          getAttendanceGrid(ctx, courseId),
          listCourseTests(ctx, courseId),
          listCourseAssignments(ctx, courseId),
        ])
        return [
          {
            students: grid.rows.length,
            sessions: grid.sessions.length,
            last: lastSessionFigure(grid.sessions, grid.rows),
            tests: tests.length,
            assignments: assignments.length,
          },
        ]
      }),
    ])
    return { role: 'lecturer', slots, needs: needs[0], glance: glance[0] }
  })
  if (!view.ok) return <ErrorState code={view.code} />

  if (view.data.role === 'student') {
    return (
      <>
        <Panel className="flex flex-col gap-2">
          <Eyebrow>{t('lecturer', { name: view.data.lecturerName })}</Eyebrow>
          <p className="text-muted-foreground">{t('studentNext')}</p>
        </Panel>
        <MyTests courseId={courseId} />
        <MyNotes courseId={courseId} />
        <MyAssignments courseId={courseId} />
        <MyAttendance courseId={courseId} />
        <MyCa courseId={courseId} />
      </>
    )
  }
  return (
    <LecturerOverview courseId={courseId} slots={view.data.slots} needs={view.data.needs} glance={view.data.glance} />
  )
}

async function LecturerOverview({
  courseId,
  slots,
  needs,
  glance,
}: {
  courseId: string
  slots: SlotView[]
  needs: NeedsItem[] | undefined
  glance: Glance | undefined
}) {
  const t = await getTranslations('courses.overview')
  const rawLocale = await getLocale()
  const locale = isLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE
  const base = `/courses/${encodeURIComponent(courseId)}`
  const creates: { href: string; icon: LucideIcon; title: string; hint: string }[] = [
    { href: `${base}/tests/new`, icon: ListChecks, title: t('newTest'), hint: t('newTestHint') },
    { href: `${base}/assignments/new`, icon: NotebookPen, title: t('newAssignment'), hint: t('newAssignmentHint') },
    { href: `${base}/notes/new`, icon: BookOpen, title: t('addNotes'), hint: t('addNotesHint') },
  ]
  const times = [...slots].sort((a, b) => a.weekday - b.weekday || a.startMinute - b.startMinute)

  return (
    <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="flex min-w-0 flex-col gap-10">
        <section aria-labelledby="overview-create" className="flex flex-col gap-4">
          <SectionHeading id="overview-create">{t('create')}</SectionHeading>
          <ul className="grid gap-3 sm:grid-cols-3">
            {creates.map(({ href, icon: Icon, title, hint }) => (
              <li key={href}>
                <Link
                  href={href}
                  className="flex h-full flex-col gap-1.5 rounded-[20px] border p-4.5 transition-[border-color,box-shadow] outline-none hover:border-input hover:shadow-sm focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <span className="mb-1.5 flex size-9 items-center justify-center rounded-xl bg-muted">
                    <Icon aria-hidden="true" className="size-4" />
                  </span>
                  <span className="font-semibold">{title}</span>
                  <span className="text-sm text-muted-foreground">{hint}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        {needs && <NeedsList items={needs} locale={locale} showCourse={false} />}
      </div>
      <div className="flex min-w-0 flex-col gap-10">
        <section aria-labelledby="overview-times" data-tour="course-timetable" className="flex flex-col gap-4">
          <SectionHeading id="overview-times">{t('classTimes')}</SectionHeading>
          {times.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('noClassTimes')}</p>
          ) : (
            <ul className="flex flex-col gap-1.5 text-sm">
              {times.map((slot) => (
                <li key={slot.id} className="flex flex-wrap justify-between gap-x-3">
                  <span className="capitalize">{weekdayName(slot.weekday, locale)}</span>
                  <span className="font-mono tracking-[0.04em] text-muted-foreground">
                    {minutesToTime(slot.startMinute)}–{minutesToTime(slot.endMinute)}
                    {slot.room ? ` · ${slot.room}` : ''}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <Link href={`${base}/timetable`} className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
            {t('editClassTimes')}
            <ArrowRight aria-hidden="true" className="size-3.5" />
          </Link>
        </section>
        {glance && (
          <section aria-labelledby="overview-glance" className="flex flex-col gap-4">
            <SectionHeading id="overview-glance">{t('glance.title')}</SectionHeading>
            <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-2 text-sm">
              <dt className="text-muted-foreground">{t('glance.students')}</dt>
              <dd className="text-right font-medium tabular-nums">{glance.students}</dd>
              <dt className="text-muted-foreground">{t('glance.lastSession')}</dt>
              <dd className="text-right font-medium tabular-nums">
                {glance.last
                  ? t('glance.lastSessionValue', {
                      attended: glance.last.attended,
                      total: glance.last.total,
                      date: formatSessionDate(glance.last.createdAt, locale, config.timeZone, 'short'),
                    })
                  : t('glance.none')}
              </dd>
              <dt className="text-muted-foreground">{t('glance.sessions')}</dt>
              <dd className="text-right font-medium tabular-nums">{glance.sessions}</dd>
              <dt className="text-muted-foreground">{t('glance.tests')}</dt>
              <dd className="text-right font-medium tabular-nums">{glance.tests}</dd>
              <dt className="text-muted-foreground">{t('glance.assignments')}</dt>
              <dd className="text-right font-medium tabular-nums">{glance.assignments}</dd>
            </dl>
          </section>
        )}
      </div>
    </div>
  )
}
