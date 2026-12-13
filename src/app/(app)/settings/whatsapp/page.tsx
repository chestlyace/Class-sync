import { getTranslations } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { ErrorState } from '@/components/error-state'
import { Panel } from '@/components/page-header'
import { getPhoneNumberState } from '@/server/auth/phone-number'
import { whatsAppCodesOpen } from '@/server/auth/phone-verification'
import { getWhatsAppSettings } from '@/server/whatsapp/link'
import { loadPage } from '../../load-page'
import { AccountSection } from '../account-section'
import { WhatsAppSettings } from '../whatsapp'
import { WhatsAppNumberCard } from '../whatsapp-number-card'

export async function generateMetadata() {
  const t = await getTranslations('settings.whatsapp')
  return { title: t('title') }
}

export default async function WhatsAppPage() {
  const t = await getTranslations('settings')
  const data = await loadPage(async (ctx) => {
    const [phoneState, whatsapp] = await Promise.all([getPhoneNumberState(ctx), getWhatsAppSettings(ctx)])
    return { phoneState, whatsapp }
  })
  if (!data.ok) return <ErrorState code={data.code} />
  const { phoneState, whatsapp } = data.data
  // Add and Change need WhatsApp codes to be on; a number the account already has can always be seen and removed.
  const codesOpen = await whatsAppCodesOpen()
  const showNumber = codesOpen || phoneState.phone !== null
  if (!showNumber && !whatsapp.available) notFound()

  return (
    <>
      {showNumber && (
        <AccountSection id="whatsapp-number" title={t('whatsappNumber.title')} description={t('whatsappNumber.description')}>
          <Panel>
            <WhatsAppNumberCard
              phone={phoneState.phone}
              verified={phoneState.verified}
              emailVerified={phoneState.emailVerified}
              canChange={codesOpen}
            />
          </Panel>
        </AccountSection>
      )}
      {whatsapp.available && (
        <AccountSection id="whatsapp" title={t('whatsapp.title')} description={t('whatsapp.description')}>
          <Panel>
            <WhatsAppSettings maskedPhone={whatsapp.maskedPhone} prefs={whatsapp.prefs} roles={whatsapp.roles} />
          </Panel>
        </AccountSection>
      )}
    </>
  )
}
