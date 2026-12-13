import { ChevronRight, CornerDownRight, Info, Plus } from 'lucide-react'
import { getLocale, getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { ErrorState } from '@/components/error-state'
import { SectionHeading } from '@/components/page-header'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import { DEFAULT_LOCALE, isLocale, type Locale } from '@/i18n/locale'
import { formatDecimal } from '@/lib/number-format'
import { cn } from '@/lib/utils'
import { getSessionUser } from '@/server/auth/session'
import { config } from '@/server/core/config'
import { getCourse, type CourseSummary } from '@/server/courses/service'
import { getCaSettings } from '@/server/performance/inputs'
import { listCourseTests, type TestSummary } from '@/server/tests/authoring'
import { loadPage } from '../../../load-page'
import { formatSessionDate } from '../../attendance-format'
import { CatchUpAudience, TestStatePill } from '../../test-state'
import { TabHeading } from '../tab-heading'
import { MyTests } from '../my-tests'

export async function generateMetadata() {
  const t = await getTranslations('tests.lecturer')
  return { title: t('listTitle') }
}

const FILTERS = ['all', 'notStarted', 'ended'] as const
type Filter = (typeof FILTERS)[number]

/** Not started, or over (ended or released). Running tests only show under All. */
function matches(test: TestSummary, filter: Filter): boolean {
  if (filter === 'notStarted') return test.state === 'not_started'
  if (filter === 'ended') return test.state === 'ended' || test.state === 'released'
  return true
}

export default async function TestListPage({ params, searchParams }: PageProps<'/courses/[courseId]/tests'>) {
  const { courseId } = await params
  const { show } = await searchParams
  const filter: Filter = FILTERS.find((f) => f !== 'all' && f === show) ?? 'all'
  // Students see their own side of this tab.
  if ((await getSessionUser())?.role === 'student') return <MyTests courseId={courseId} />
  const t = await getTranslations('tests.lecturer')
  const rawLocale = await getLocale()
  const locale = isLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE
  const view = await loadPage<{ course: CourseSummary; tests: TestSummary[]; testPoints: number }>(async (ctx) => {
    const tests = await listCourseTests(ctx, courseId) // FORBIDDEN unless I teach this course
    const [course, settings] = await Promise.all([getCourse(ctx, courseId), getCaSettings(ctx.db, courseId)])
    return { course, tests, testPoints: settings.testPoints }
  })
  if (!view.ok) return <ErrorState code={view.code} />
  const { course, tests, testPoints } = view.data
  const courseHref = `/courses/${encodeURIComponent(course.id)}`
  const shown = groupCatchUps(tests).filter(({ test }) => matches(test, filter))

  return (
    <>
      <TabHeading
        title={t('listTitle')}
        actions={
          <Link href={`${courseHref}/tests/new`} data-tour="new-test" className={buttonVariants({ variant: 'default' })}>
            <Plus aria-hidden="true" data-icon="inline-start" />
            {t('new')}
          </Link>
        }
      />

      {testPoints === 0 && (
        // Every test counts toward the CA, but only once the CA gives tests some points.
        <p className="flex items-start gap-2 rounded-3xl border bg-muted/40 px-4 py-3 text-sm sm:px-5">
          <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <span>
            {t('pointsZero')}{' '}
            <Link href={`${courseHref}/performance#ca-settings`} className="font-medium text-primary underline-offset-4 hover:underline">
              {t('pointsLink')}
            </Link>
          </span>
        </p>
      )}

      <section aria-labelledby="test-list" className="flex flex-col gap-4">
        <SectionHeading id="test-list">
          {t('listTitle')} · {t('count', { count: tests.length })}
        </SectionHeading>
        {tests.length > 0 && (
          <nav aria-label={t('filter.label')} className="flex self-start rounded-full bg-accent p-1">
            {FILTERS.map((f) => (
              <Link
                key={f}
                href={f === 'all' ? `${courseHref}/tests` : `${courseHref}/tests?show=${f}`}
                aria-current={f === filter ? 'page' : undefined}
                className={cn(
                  'flex h-8 items-center rounded-full px-3.5 text-sm font-medium whitespace-nowrap text-subtle outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                  f === filter && 'bg-background font-semibold text-foreground',
                )}
              >
                {t(`filter.${f}`)}
              </Link>
            ))}
          </nav>
        )}
        {tests.length === 0 ? (
          <p className="max-w-prose text-muted-foreground">{t('empty')}</p>
        ) : shown.length === 0 ? (
          <p className="max-w-prose text-muted-foreground">{t('filter.none')}</p>
        ) : (
          <ul className="flex flex-col divide-y rounded-3xl border">
            {shown.map(({ test, catchUps }) => (
              <li key={test.id}>
                <TestRow test={test} courseHref={courseHref} locale={locale} />
                {catchUps.length > 0 && (
                  // Each catch-up sits under the test it catches up on.
                  <ul className="flex flex-col divide-y border-t">
                    {catchUps.map((catchUp) => (
                      <li key={catchUp.id}>
                        <TestRow test={catchUp} courseHref={courseHref} locale={locale} nested />
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}

/**
 * Originals in list order (newest first), each with its catch-ups in the same order. A catch-up
 * whose original is not in the list stands on its own.
 */
function groupCatchUps(tests: TestSummary[]): { test: TestSummary; catchUps: TestSummary[] }[] {
  const ids = new Set(tests.map((t) => t.id))
  const under = new Map<string, TestSummary[]>()
  for (const test of tests) {
    if (!test.catchUpOf || !ids.has(test.catchUpOf.id)) continue
    under.set(test.catchUpOf.id, [...(under.get(test.catchUpOf.id) ?? []), test])
  }
  return tests
    .filter((t) => !t.catchUpOf || !ids.has(t.catchUpOf.id))
    .map((test) => ({ test, catchUps: under.get(test.id) ?? [] }))
}

async function TestRow({
  test,
  courseHref,
  locale,
  nested = false,
}: {
  test: TestSummary
  courseHref: string
  locale: Locale
  nested?: boolean
}) {
  const [t, tCatchUp] = await Promise.all([getTranslations('tests.lecturer'), getTranslations('tests.catchUp')])
  return (
    <Link
      href={`${courseHref}/tests/${encodeURIComponent(test.id)}`}
      className={cn(
        'flex items-center gap-4 py-3.5 pr-4 transition-colors hover:bg-muted/60 sm:pr-5',
        nested ? 'pl-6 sm:pl-8' : 'pl-4 sm:pl-5',
      )}
    >
      {nested && <CornerDownRight aria-hidden="true" className="mt-0.5 size-4 shrink-0 self-start text-muted-foreground" />}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="min-w-0 truncate font-medium">{test.title}</span>
          {test.catchUpOf && <Badge variant="secondary">{tCatchUp('badge')}</Badge>}
          {!test.countsInCa && <Badge variant="outline">{t('practice')}</Badge>}
          <TestStatePill state={test.state} />
          {test.state === 'not_started' && test.joined > 0 && (
            <span className="text-sm text-muted-foreground">{t('waiting', { count: test.joined })}</span>
          )}
        </span>
        <span className="text-sm text-muted-foreground">
          {test.catchUpFor && (
            <>
              <CatchUpAudience catchUpFor={test.catchUpFor} pickedCount={test.pickedCount} missedCount={test.missedCount} /> ·{' '}
            </>
          )}
          {t('questionCount', { count: test.questionCount })} ·{' '}
          {t('totalMarks', { total: formatDecimal(test.totalMarks, locale), count: test.totalMarks })} ·{' '}
          {t('duration', { minutes: test.durationMinutes })}
        </span>
        {test.startedAt && (
          <span className="font-mono text-xs tracking-[0.04em] text-muted-foreground">
            {t('startedOn', { date: formatSessionDate(test.startedAt, locale, config.timeZone) })}
          </span>
        )}
      </div>
      <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
    </Link>
  )
}
