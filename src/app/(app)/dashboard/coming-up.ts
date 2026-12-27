import type { WeekRow } from '@/server/schedule/views'

/** Student Today's "Coming up": this week's classes that have not ended yet, in timetable order. */
export function upcomingRows(rows: WeekRow[], now: Date): WeekRow[] {
  return rows.filter((row) => row.occurrence.endsAt > now)
}
