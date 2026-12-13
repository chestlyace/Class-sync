import { getTranslations } from 'next-intl/server'
import type { Locale } from '@/i18n/locale'
import { cn } from '@/lib/utils'
import { config } from '@/server/core/config'
import { addDays } from '@/server/lib/local-time'
import type { WeekRow } from '@/server/schedule/views'
import { RowBadge } from './row-badge'
import { formatDay, formatTime } from './schedule-format'

/**
 * The week, one column per day on wide screens (Monday to Saturday, Sunday only when it has a class),
 * stacked days on phones, where days without a class are left out. `card` gives each class its
 * details line and controls.
 */
export async function WeekGrid({
  weekStart,
  rows,
  today,
  at,
  locale,
  card,
}: {
  weekStart: string
  rows: WeekRow[]
  today: string
  at: Date
  locale: Locale
  card: (row: WeekRow) => { details: string; actions: React.ReactNode }
}) {
  const t = await getTranslations('schedule')
  const byDay = new Map<string, WeekRow[]>()
  for (const row of rows) byDay.set(row.occurrence.date, [...(byDay.get(row.occurrence.date) ?? []), row])
  const dates = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)).filter((d, i) => i < 6 || byDay.has(d))
  const time = (d: Date) => formatTime(d, config.timeZone)

  return (
    <ol className={cn('grid gap-3 lg:gap-2', dates.length === 7 ? 'lg:grid-cols-7' : 'lg:grid-cols-6')}>
      {dates.map((date) => {
        const dayRows = byDay.get(date) ?? []
        const isToday = date === today
        // Today: the Now line goes before the first class that isn't over yet.
        const firstLeft = dayRows.findIndex((r) => r.occurrence.endsAt.getTime() > at.getTime())
        const nowAt = isToday ? (firstLeft < 0 ? dayRows.length : firstLeft) : -1
        const nowLine = (
          <li key="now" className="flex items-center gap-2 px-1" aria-hidden="true">
            <span className="font-mono text-[11px] font-semibold text-primary tabular-nums">
              {t('now', { time: time(at) })}
            </span>
            <span className="h-px flex-1 bg-primary" />
          </li>
        )
        return (
          <li
            key={date}
            className={cn(
              'flex min-w-0 flex-col gap-2 rounded-[20px] p-2',
              isToday && 'bg-accent',
              dayRows.length === 0 && !isToday && 'hidden lg:flex',
            )}
          >
            <h3
              className={cn(
                'px-1 pt-1 font-mono text-xs font-semibold tracking-[0.1em] text-muted-foreground uppercase',
                isToday && 'text-foreground',
              )}
            >
              <time dateTime={date} aria-current={isToday ? 'date' : undefined}>
                {formatDay(date, locale, 'short')}
              </time>
            </h3>
            {dayRows.length === 0 && !isToday ? (
              <p className="px-1 text-[13px] text-muted-foreground">{t('freeDay')}</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {dayRows.flatMap((row, i) => {
                  const { occurrence: occ } = row
                  const cancelled = row.badge === 'cancelled'
                  const live = !cancelled && occ.startsAt.getTime() <= at.getTime() && at.getTime() < occ.endsAt.getTime()
                  const { details, actions } = card(row)
                  const item = (
                    <li
                      key={occ.key}
                      className={cn(
                        'flex min-w-0 flex-col items-start gap-1.5 rounded-2xl border bg-card p-3',
                        live && 'border-primary ring-1 ring-primary/30',
                        cancelled && 'text-muted-foreground',
                      )}
                    >
                      <span className="font-mono text-xs tabular-nums">
                        {time(occ.startsAt)}–{time(occ.endsAt)}
                      </span>
                      <span className={cn('font-medium leading-snug break-words', cancelled && 'line-through')}>
                        {row.courseTitle}
                      </span>
                      <div className="flex flex-wrap gap-1.5 empty:hidden">
                        <RowBadge badge={row.badge} replacesDate={row.replacesDate} online={occ.online} locale={locale} />
                      </div>
                      {details && <span className="text-[13px] text-muted-foreground">{details}</span>}
                      {actions}
                    </li>
                  )
                  return i === nowAt ? [nowLine, item] : [item]
                })}
                {nowAt === dayRows.length && nowLine}
              </ul>
            )}
          </li>
        )
      })}
    </ol>
  )
}
