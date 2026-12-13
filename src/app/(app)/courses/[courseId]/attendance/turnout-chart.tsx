import { getTranslations } from 'next-intl/server'
import { SectionHeading } from '@/components/page-header'
import type { Locale } from '@/i18n/locale'
import type { GridRow, GridSession } from '@/server/attendance/reports'
import { config } from '@/server/core/config'
import { formatSessionDate } from '../../attendance-format'

const MAX_BARS = 30

/** One bar per check-in (the latest 30): the share of the students it counted who were present. */
export async function TurnoutChart({
  sessions,
  rows,
  locale,
}: {
  sessions: GridSession[]
  rows: GridRow[]
  locale: Locale
}) {
  const t = await getTranslations('attendance.lecturer.turnout')
  const bars = sessions.slice(-MAX_BARS).map((s) => {
    const counted = rows.filter((r) => r.statuses[s.id] != null && r.statuses[s.id] !== 'not_enrolled')
    const present = counted.filter((r) => r.statuses[s.id] === 'present').length
    return {
      id: s.id,
      date: formatSessionDate(s.createdAt, locale, config.timeZone, 'short'),
      present,
      total: counted.length,
    }
  })
  const withStudents = bars.filter((b) => b.total > 0)
  if (withStudents.length === 0) return null
  const average = Math.round(
    (withStudents.reduce((sum, b) => sum + b.present / b.total, 0) / withStudents.length) * 100,
  )

  return (
    <section aria-labelledby="turnout" className="flex flex-col gap-4">
      <SectionHeading id="turnout">{t('title')}</SectionHeading>
      <p className="text-sm text-muted-foreground">
        {t('average', { percent: average, count: withStudents.length })}
      </p>
      <div className="flex gap-3 rounded-[20px] border bg-card p-4 sm:p-5">
        <div aria-hidden="true" className="flex h-40 flex-col justify-between font-mono text-[11px] text-muted-foreground">
          <span>100%</span>
          <span>50%</span>
          <span>0%</span>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <ol className="relative flex h-40 items-end gap-1 border-b">
            <span aria-hidden="true" className="absolute inset-x-0 top-0 border-t border-dashed" />
            <span aria-hidden="true" className="absolute inset-x-0 top-1/2 border-t border-dashed" />
            {bars.map((b, i) => {
              const label = t('bar', { date: b.date, present: b.present, total: b.total })
              const share = b.total > 0 ? b.present / b.total : 0
              return (
                <li key={b.id} title={label} className="relative flex h-full min-w-0 flex-1 items-end">
                  <span className="sr-only">{label}</span>
                  <span
                    aria-hidden="true"
                    className={
                      i === bars.length - 1
                        ? 'w-full rounded-t-[4px] bg-primary'
                        : 'w-full rounded-t-[4px] bg-primary/35'
                    }
                    style={{ height: `${Math.max(share * 100, b.present > 0 ? 2 : 0)}%` }}
                  />
                </li>
              )
            })}
          </ol>
          <div aria-hidden="true" className="flex justify-between font-mono text-[11px] text-muted-foreground">
            <span>{bars[0].date}</span>
            {bars.length > 1 && <span>{bars[bars.length - 1].date}</span>}
          </div>
        </div>
      </div>
    </section>
  )
}
