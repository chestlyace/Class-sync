import type { InboxEntry } from '@/components/notifications/types'
import { formatNotificationTime } from '@/lib/notification-time'
import { config } from '@/server/core/config'
import type { Locale } from '@/server/core/context'
import type { InboxItem } from '@/server/notifications/service'

/** How many of the latest inbox items the bell's menu shows. */
export const NAV_INBOX_ITEMS = 8

/** Inbox items as the nav and the page show them, with their time already formatted. */
export function toEntries(items: InboxItem[], locale: Locale, now: Date = new Date()): InboxEntry[] {
  return items.map((item) => ({
    id: item.id,
    title: item.title,
    body: item.body,
    url: item.url,
    when: formatNotificationTime(item.at, now, locale, config.timeZone),
    unread: item.unread,
  }))
}
