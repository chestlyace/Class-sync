import { getLocale, getTranslations } from 'next-intl/server'
import { Panel } from '@/components/page-header'
import { DEFAULT_LOCALE, isLocale } from '@/i18n/locale'
import { AccountSection } from '../account-section'
import { LanguageSwitch, ThemeSwitch } from '../settings-forms'

export async function generateMetadata() {
  const t = await getTranslations('settings.preferences')
  return { title: t('title') }
}

export default async function AppearancePage() {
  const t = await getTranslations('settings.preferences')
  const rawLocale = await getLocale()
  const locale = isLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE
  return (
    <AccountSection id="preferences" title={t('title')} description={t('description')}>
      <Panel className="flex flex-col gap-6">
        <LanguageSwitch locale={locale} />
        <ThemeSwitch />
      </Panel>
    </AccountSection>
  )
}
