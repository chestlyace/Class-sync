import { CalendarClock, ClipboardPen, ListChecks } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import { RowLink, Rows } from '@/components/rows'
import { buttonVariants } from '@/components/ui/button'
import type { Locale } from '@/i18n/locale'
import { config } from '@/server/core/config'
import { localDateOf } from '@/server/lib/local-time'
import type { NeedsItem } from '@/server/today/needs'
import { formatDay, formatTime } from '../schedule/schedule-format'

/** "Needs you" rows. On a course page (`showCourse` off) the course name is left out. */
export async function NeedsList({ items, locale, showCourse }: { items: NeedsItem[]; locale: Locale; showCourse: boolean }) {
  const t = await getTranslations('dashboard.needs')
  const course = (title: string) => (showCourse ? [title] : [])
  const action = (label: string) => <span className={buttonVariants({ variant: 'outline', size: 'sm' })}>{label}</span>
  return (
    <section aria-labelledby="needs-you" className="flex flex-col gap-3.5">
      <div className="flex items-center gap-2.5">
        <h2 id="needs-you" className="text-lg font-semibold">
          {t('title')}
        </h2>
        {items.length > 0 && (
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-muted px-1.5 text-xs font-semibold tabular-nums">
            {items.length}
          </span>
        )}
      </div>
      {items.length === 0 ? (
        <p className="text-muted-foreground">{t('empty')}</p>
      ) : (
        <Rows>
          {items.map((item) => {
            const base = `/courses/${encodeURIComponent(item.courseId)}`
            if (item.kind === 'mark') {
              return (
                <RowLink
                  key={`mark-${item.assignmentId}`}
                  href={`${base}/assignments/${encodeURIComponent(item.assignmentId)}`}
                  icon={ClipboardPen}
                  title={t('mark', { count: item.count })}
                  meta={[item.title, ...course(item.courseTitle)].join(' · ')}
                  side={action(t('markAction'))}
                />
              )
            }
            if (item.kind === 'release') {
              return (
                <RowLink
                  key={`release-${item.testId}`}
                  href={`${base}/tests/${encodeURIComponent(item.testId)}/results`}
                  icon={ListChecks}
                  title={t('release', { title: item.title })}
                  meta={[...course(item.courseTitle), t('joined', { count: item.joined })].join(' · ')}
                  side={action(t('releaseAction'))}
                />
              )
            }
            const day = formatDay(localDateOf(item.startsAt, config.timeZone), locale, 'medium')
            return (
              <RowLink
                key={`answer-${item.sittingKey}`}
                href="/schedule"
                icon={CalendarClock}
                title={t('answer')}
                meta={[...course(item.courseTitle), `${day}, ${formatTime(item.startsAt, config.timeZone)}`].join(' · ')}
                side={action(t('answerAction'))}
              />
            )
          })}
        </Rows>
      )}
    </section>
  )
}
