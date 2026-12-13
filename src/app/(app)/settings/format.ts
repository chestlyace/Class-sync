import type { Locale } from '@/i18n/locale'
import { config } from '@/server/core/config'

/** "9 Nov 2026" / "9 nov. 2026", in the app's time zone. */
export function dayFormatter(locale: Locale): (date: Date) => string {
  const format = new Intl.DateTimeFormat(locale === 'fr' ? 'fr-FR' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: config.timeZone,
  })
  return (date) => format.format(date)
}
