import { Link, Section, Text } from '@react-email/components'
import type { Locale } from '@/server/core/context'
import { CtaLink, EmailFrame } from './notification-layout'
import { emailTranslator } from './verify-email'

/**
 * The one reminder sent to an account never confirmed two days after sign-up
 * (src/server/accounts/unverified.ts). `whatsapp` adds the "confirm with a WhatsApp code" way in,
 * shown only while WhatsApp codes are switched on.
 */
export function VerifyReminderEmail({ url, locale, whatsapp }: { url: string; locale: Locale; whatsapp: boolean }) {
  const e = emailTranslator(locale)
  const body = { fontSize: '16px', lineHeight: '24px' }
  return (
    <EmailFrame locale={locale}>
      <Text style={body}>{e('verifyReminder.greeting')}</Text>
      <Text style={body}>{e('verifyReminder.body')}</Text>
      <Section style={{ margin: '24px 0' }}>
        <CtaLink href={url}>{e('verifyReminder.cta')}</CtaLink>
      </Section>
      {whatsapp && <Text style={body}>{e('verifyReminder.whatsapp')}</Text>}
      <Text style={{ fontSize: '14px', lineHeight: '20px', color: '#52525b' }}>{e('verifyReminder.fallback')}</Text>
      <Link href={url} style={{ fontSize: '14px', wordBreak: 'break-all' }}>
        {url}
      </Link>
      <Text style={{ fontSize: '13px', color: '#71717a', marginTop: '24px' }}>{e('verifyReminder.removal')}</Text>
      <Text style={{ fontSize: '13px', color: '#71717a' }}>{e('verifyReminder.ignore')}</Text>
    </EmailFrame>
  )
}
