import { render } from '@react-email/render'
import { describe, expect, it } from 'vitest'
import en from '../../../messages/en.json'
import fr from '../../../messages/fr.json'
import { emailSubject } from './templates/verify-email'
import { VerifyReminderEmail } from './templates/verify-reminder'

const url = 'https://clasync.test/api/auth/verify-email?token=t&callbackURL=%2Fdashboard'

describe('VerifyReminderEmail', () => {
  it('carries the confirmation link, the removal notice and, when on, the WhatsApp way in', async () => {
    const text = await render(<VerifyReminderEmail url={url} locale="en" whatsapp />, { plainText: true })
    expect(text).toContain(url)
    expect(text).toContain(en.email.verifyReminder.removal)
    expect(text).toContain(en.email.verifyReminder.whatsapp)
  })

  it('leaves the WhatsApp line out while WhatsApp codes are off', async () => {
    const text = await render(<VerifyReminderEmail url={url} locale="en" whatsapp={false} />, { plainText: true })
    expect(text).not.toContain(en.email.verifyReminder.whatsapp)
    expect(text).toContain(url)
  })

  it('is written in the account language, with a localized subject', async () => {
    const html = await render(<VerifyReminderEmail url={url} locale="fr" whatsapp={false} />)
    expect(html).toContain('lang="fr"')
    expect(html).toContain(fr.email.verifyReminder.cta)
    expect(emailSubject('verifyReminder', 'fr')).toBe(fr.email.verifyReminder.subject)
    expect(emailSubject('verifyReminder', 'en')).toBe(en.email.verifyReminder.subject)
  })
})
