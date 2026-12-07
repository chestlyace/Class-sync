import { ArrowLeft, ArrowRight } from 'lucide-react'
import { getLocale, getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { ErrorState } from '@/components/error-state'
import { NotificationList } from '@/components/notifications/notification-list'
import { PageHeader } from '@/components/page-header'
import { buttonVariants } from '@/components/ui/button'
import { DEFAULT_LOCALE, isLocale } from '@/i18n/locale'
import { listNotifications, unreadCount } from '@/server/notifications/service'
import { loadPage } from '../load-page'
import { MarkAllReadButton } from './mark-all-read-button'
import { toEntries } from './entries'

export async function generateMetadata() {
  const t = await getTranslations('notifications')
  return { title: t('title') }
}

/** Every inbox item worth checking, newest first, 20 at a time. */
export default async function NotificationsPage({ searchParams }: PageProps<'/notifications'>) {
  const t = await getTranslations('notifications')
  const rawLocale = await getLocale()
  const locale = isLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE
  const { before: rawBefore } = await searchParams
  const parsed = typeof rawBefore === 'string' ? new Date(rawBefore) : undefined
  const before = parsed && !Number.isNaN(parsed.getTime()) ? parsed : undefined

  const view = await loadPage(async (ctx) => {
    const [list, unread] = await Promise.all([listNotifications(ctx, { before }), unreadCount(ctx)])
    return { ...list, unread }
  })
  if (!view.ok) return <ErrorState code={view.code} />
  const { items, more, unread } = view.data
  const last = items.at(-1)

  return (
    <>
      <PageHeader
        title={t('title')}
        description={t('description')}
        actions={unread > 0 ? <MarkAllReadButton /> : undefined}
      />
      {items.length === 0 ? (
        <p className="text-muted-foreground">{before ? t('noOlder') : t('empty')}</p>
      ) : (
        <NotificationList entries={toEntries(items, locale)} unreadLabel={t('unread')} />
      )}
      {(before || (more && last)) && (
        <nav aria-label={t('pages')} className="flex flex-wrap justify-between gap-2">
          {before ? (
            <Link href="/notifications" className={buttonVariants({ variant: 'outline' })}>
              <ArrowLeft aria-hidden="true" data-icon="inline-start" />
              {t('newest')}
            </Link>
          ) : (
            <span />
          )}
          {more && last && (
            <Link
              href={`/notifications?before=${encodeURIComponent(last.at.toISOString())}`}
              className={buttonVariants({ variant: 'outline' })}
            >
              {t('showOlder')}
              <ArrowRight aria-hidden="true" data-icon="inline-end" />
            </Link>
          )}
        </nav>
      )}
    </>
  )
}
