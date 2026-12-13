import { getTranslations } from 'next-intl/server'
import { PageHeader } from '@/components/page-header'
import { getPhoneNumberState } from '@/server/auth/phone-number'
import { whatsAppCodesOpen } from '@/server/auth/phone-verification'
import { getSessionUser } from '@/server/auth/session'
import { getWhatsAppSettings } from '@/server/whatsapp/link'
import { loadPage } from '../load-page'
import { AccountNav, type AccountSectionKey } from './account-nav'

/** Account: the side menu next to whichever section is open. */
export default async function AccountLayout({ children }: LayoutProps<'/settings'>) {
  const user = await getSessionUser()
  if (!user) return null
  const t = await getTranslations('settings')
  const isLecturer = user.role === 'lecturer'
  // WhatsApp shows when there is a number to see or something to switch on; kept in the menu if the check fails.
  const whatsapp = await loadPage(async (ctx) => {
    const [codesOpen, phone, settings] = await Promise.all([
      whatsAppCodesOpen(),
      getPhoneNumberState(ctx),
      getWhatsAppSettings(ctx),
    ])
    return codesOpen || phone.phone !== null || settings.available
  })
  const sections: AccountSectionKey[] = [
    'profile',
    'appearance',
    'notifications',
    ...(!whatsapp.ok || whatsapp.data ? (['whatsapp'] as const) : []),
    'security',
    isLecturer ? 'schools' : 'classes',
    ...(isLecturer ? (['ai'] as const) : []),
    'guides',
  ]

  return (
    <>
      <PageHeader eyebrow={isLecturer ? t('lecturer') : t('student')} title={t('title')} />
      <div className="grid gap-8 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10">
        <AccountNav sections={sections} />
        <div className="flex min-w-0 flex-col gap-8">{children}</div>
      </div>
    </>
  )
}
