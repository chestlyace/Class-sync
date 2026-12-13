import type { InboxEntry } from '@/components/notifications/types'
import { formatNotificationTime } from '@/lib/notification-time'
import { config } from '@/server/core/config'
import type { Locale } from '@/server/core/context'
import type { InboxItem } from '@/server/notifications/service'

/** Inbox items as the page shows them, with their time already formatted. */
export function toEntries(items: InboxItem[], locale: Locale, now: Date = new Date()): InboxEntry[] {
  return items.map((item) => ({
    id: item.id,
    kind: item.kind,
    title: item.title,
    body: item.body,
    url: item.url,
    when: formatNotificationTime(item.at, now, locale, config.timeZone),
    unread: item.unread,
  }))
}
