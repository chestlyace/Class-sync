/**
 * When an inbox item last changed, short: "5 min ago" / "il y a 5 min" within the hour, hours
 * within the day, then the weekday and date ("Mon 24 Nov"). Formatted on the server, so the page
 * and the browser agree.
 */
export function formatNotificationTime(at: Date, now: Date, locale: 'en' | 'fr', timeZone: string): string {
  const minutes = Math.max(0, Math.round((now.getTime() - at.getTime()) / 60_000))
  const relative = new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style: 'short' })
  if (minutes < 1) return relative.format(0, 'minute')
  if (minutes < 60) return relative.format(-minutes, 'minute')
  if (minutes < 24 * 60) return relative.format(-Math.floor(minutes / 60), 'hour')
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, {
    timeZone,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(at)
}
