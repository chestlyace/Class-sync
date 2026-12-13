import { ArrowLeft, ArrowRight } from 'lucide-react'
import { getLocale, getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { ErrorState } from '@/components/error-state'
import { NotificationList } from '@/components/notifications/notification-list'
import { PageHeader, Panel, SectionHeading } from '@/components/page-header'
import { buttonVariants } from '@/components/ui/button'
import { DEFAULT_LOCALE, isLocale } from '@/i18n/locale'
import { cn } from '@/lib/utils'
import { now } from '@/server/core/clock'
import { config } from '@/server/core/config'
import { localDateOf, weekStartOf } from '@/server/lib/local-time'
import { listNotifications, unreadCount, type InboxItem } from '@/server/notifications/service'
import { loadPage } from '../load-page'
import { MarkAllReadButton } from './mark-all-read-button'
import { toEntries } from './entries'

export async function generateMetadata() {
  const t = await getTranslations('notifications')
  return { title: t('title') }
}

type Group = 'today' | 'week' | 'earlier'

/** Today, This week (from Monday) and Earlier, in the school's time zone. Items arrive newest first. */
function groupItems(items: InboxItem[], at: Date): [Group, InboxItem[]][] {
  const today = localDateOf(at, config.timeZone)
  const monday = weekStartOf(today)
  const groups = new Map<Group, InboxItem[]>()
  for (const item of items) {
    const date = localDateOf(item.at, config.timeZone)
    const group: Group = date === today ? 'today' : date >= monday ? 'week' : 'earlier'
    groups.set(group, [...(groups.get(group) ?? []), item])
  }
  return [...groups]
}

/** Every inbox item worth checking, newest first, 20 at a time; `?show=unread` keeps only unread ones. */
export default async function NotificationsPage({ searchParams }: PageProps<'/notifications'>) {
  const t = await getTranslations('notifications')
  const rawLocale = await getLocale()
  const locale = isLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE
  const { before: rawBefore, show } = await searchParams
  const unreadOnly = show === 'unread'
  const parsed = typeof rawBefore === 'string' ? new Date(rawBefore) : undefined
  const before = parsed && !Number.isNaN(parsed.getTime()) ? parsed : undefined

  const view = await loadPage(async (ctx) => {
    const [list, unread] = await Promise.all([listNotifications(ctx, { before, unreadOnly }), unreadCount(ctx)])
    return { ...list, unread }
  })
  if (!view.ok) return <ErrorState code={view.code} />
  const { items, more, unread } = view.data
  const last = items.at(-1)
  const at = now()
  const base = unreadOnly ? '/notifications?show=unread' : '/notifications'
  const older = last ? `${base}${unreadOnly ? '&' : '?'}before=${encodeURIComponent(last.at.toISOString())}` : null

  const filter = (
    <nav aria-label={t('filter.label')} className="flex rounded-full bg-accent p-1">
      {(
        [
          ['all', '/notifications', !unreadOnly],
          ['unread', '/notifications?show=unread', unreadOnly],
        ] as const
      ).map(([key, href, current]) => (
        <Link
          key={key}
          href={href}
          aria-current={current ? 'page' : undefined}
          className={cn(
            'flex h-8 items-center rounded-full px-3.5 text-sm font-medium text-subtle outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
            current && 'bg-background font-semibold text-foreground',
          )}
        >
          {t(`filter.${key}`)}
        </Link>
      ))}
    </nav>
  )

  return (
    <>
      <PageHeader
        title={t('title')}
        description={t('description')}
        actions={
          <>
            {filter}
            {unread > 0 && <MarkAllReadButton />}
          </>
        }
      />
      {items.length === 0 ? (
        unreadOnly && !before ? (
          <Panel className="flex flex-col items-start gap-3">
            <h2 className="text-lg font-semibold tracking-tight">{t('upToDate.title')}</h2>
            <p className="text-muted-foreground">{t('upToDate.body')}</p>
            <Link href="/notifications" className={buttonVariants({ variant: 'outline', size: 'sm' })}>
              {t('upToDate.showAll')}
            </Link>
          </Panel>
        ) : (
          <p className="text-muted-foreground">{before ? t('noOlder') : t('empty')}</p>
        )
      ) : (
        groupItems(items, at).map(([group, groupItems]) => (
          <section key={group} aria-labelledby={`inbox-${group}`} className="flex flex-col gap-3">
            <SectionHeading id={`inbox-${group}`}>{t(`groups.${group}`)}</SectionHeading>
            <NotificationList
              entries={toEntries(groupItems, locale, at)}
              unreadLabel={t('unread')}
              newLabel={t('newBadge')}
            />
          </section>
        ))
      )}
      {(before || (more && older)) && (
        <nav aria-label={t('pages')} className="flex flex-wrap justify-between gap-2">
          {before ? (
            <Link href={base} className={buttonVariants({ variant: 'outline' })}>
              <ArrowLeft aria-hidden="true" data-icon="inline-start" />
              {t('newest')}
            </Link>
          ) : (
            <span />
          )}
          {more && older && (
            <Link href={older} className={buttonVariants({ variant: 'outline' })}>
              {t('showOlder')}
              <ArrowRight aria-hidden="true" data-icon="inline-end" />
            </Link>
          )}
        </nav>
      )}
    </>
  )
}
