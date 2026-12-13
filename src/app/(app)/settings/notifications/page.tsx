import { getLocale, getTranslations } from 'next-intl/server'
import { ErrorState } from '@/components/error-state'
import { Panel } from '@/components/page-header'
import { DEFAULT_LOCALE, isLocale } from '@/i18n/locale'
import { announcementsEnabled } from '@/server/broadcasts/unsubscribe'
import { getClassReminders } from '@/server/push/preferences'
import { listMyDevices } from '@/server/push/subscriptions'
import { loadPage } from '../../load-page'
import { AccountSection } from '../account-section'
import { AnnouncementsSwitch } from '../announcements'
import { dayFormatter } from '../format'
import { NotificationsSettings } from '../notifications'

export async function generateMetadata() {
  const t = await getTranslations('settings.notifications')
  return { title: t('title') }
}

export default async function NotificationsPage() {
  const t = await getTranslations('settings.notifications')
  const rawLocale = await getLocale()
  const day = dayFormatter(isLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE)
  const data = await loadPage(async (ctx) => {
    const [devices, announcements, classReminders] = await Promise.all([
      listMyDevices(ctx),
      announcementsEnabled(ctx),
      // Only students have the class reminder switch.
      ctx.user.role === 'student' ? getClassReminders(ctx) : null,
    ])
    return { devices, announcements, classReminders }
  })
  if (!data.ok) return <ErrorState code={data.code} />
  const { devices, announcements, classReminders } = data.data

  return (
    <AccountSection id="notifications" title={t('title')} description={t('description')}>
      <Panel>
        <NotificationsSettings
          devices={devices.map((d) => ({ id: d.id, label: d.label, added: day(d.createdAt) }))}
          classReminders={classReminders}
        />
        <div className="mt-6 border-t pt-6">
          <AnnouncementsSwitch initial={announcements} />
        </div>
      </Panel>
    </AccountSection>
  )
}
