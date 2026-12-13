import { getTranslations } from 'next-intl/server'
import { ErrorState } from '@/components/error-state'
import { Panel } from '@/components/page-header'
import { googleErrorKey } from '@/lib/auth-errors'
import { isGoogleSignInEnabled } from '@/server/auth/google'
import { getPhoneNumberState } from '@/server/auth/phone-number'
import { listSignInMethods } from '@/server/auth/sign-in-methods'
import { loadPage } from '../../load-page'
import { AccountSection } from '../account-section'
import { ChangePasswordForm, GoogleSignInMethod } from '../settings-forms'

export async function generateMetadata() {
  const t = await getTranslations('settings.nav')
  return { title: t('security') }
}

export default async function SecurityPage({ searchParams }: PageProps<'/settings/security'>) {
  // Connecting Google that failed comes back here with `error`.
  const googleError = googleErrorKey((await searchParams).error)
  const t = await getTranslations('settings')
  const data = await loadPage(async (ctx) => {
    const [signIn, phoneState] = await Promise.all([listSignInMethods(ctx), getPhoneNumberState(ctx)])
    return { signIn, emailVerified: phoneState.emailVerified }
  })
  if (!data.ok) return <ErrorState code={data.code} />
  const { signIn, emailVerified } = data.data

  return (
    <>
      {(isGoogleSignInEnabled() || signIn.googleAccountId) && (
        <AccountSection id="sign-in-methods" title={t('signInMethods.title')} description={t('signInMethods.description')}>
          <Panel>
            <GoogleSignInMethod
              googleAccountId={signIn.googleAccountId}
              hasPassword={signIn.password}
              emailVerified={emailVerified}
              error={googleError}
            />
          </Panel>
        </AccountSection>
      )}
      {/* An account made with Google has no password to change. */}
      {signIn.password && (
        <AccountSection id="password" title={t('password.title')} description={t('password.description')}>
          <Panel>
            <ChangePasswordForm />
          </Panel>
        </AccountSection>
      )}
    </>
  )
}
