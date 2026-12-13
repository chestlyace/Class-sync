import { ChevronRight, ShieldCheck } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Panel } from '@/components/page-header'
import { initials } from '@/lib/person-name'
import { getSessionUser } from '@/server/auth/session'
import { isAdmin } from '@/server/core/admin'
import { isAccountVerified } from '@/server/core/guards'
import { AccountSection } from './account-section'
import { NameForm } from './settings-forms'

export async function generateMetadata() {
  const t = await getTranslations('settings')
  return { title: t('title') }
}

export default async function ProfilePage({ searchParams }: PageProps<'/settings'>) {
  // A Google connection started before Account had sections comes back here with its error.
  const { error } = await searchParams
  if (typeof error === 'string') redirect(`/settings/security?error=${encodeURIComponent(error)}`)
  const user = await getSessionUser()
  if (!user) return null
  const t = await getTranslations('settings')
  // Server-side only: the admin strings aren't sent to the browser outside the admin area.
  const tAdmin = await getTranslations('admin')
  const isLecturer = user.role === 'lecturer'
  const accountVerified = isAccountVerified(user)

  return (
    <>
      <AccountSection id="profile" title={t('profile.title')} description={t('profile.description')}>
        <Panel className="flex flex-wrap items-center gap-5">
          <span
            aria-hidden="true"
            className="flex size-16 shrink-0 items-center justify-center rounded-full bg-foreground font-mono text-xl font-semibold text-background"
          >
            {initials(user.name)}
          </span>
          <div className="flex min-w-0 flex-[1_1_220px] flex-col gap-0.5">
            <span className="text-xl font-semibold break-words">{user.name}</span>
            <span className="break-all text-subtle">{user.email}</span>
            <span className="font-mono text-[11px] font-semibold tracking-[0.1em] text-muted-foreground uppercase">
              {isLecturer ? t('lecturer') : t('student')} · {accountVerified ? t('account.verified') : t('account.unverified')}
              {accountVerified && !user.emailVerified ? ` · ${t('account.emailUnverified')}` : ''}
            </span>
          </div>
          <NameForm initialName={user.name} />
        </Panel>
      </AccountSection>

      {isAdmin(user) && (
        <Link
          href="/admin"
          className="group flex items-center gap-4 rounded-3xl border bg-card px-5 py-4 outline-none transition-colors hover:border-foreground/30 focus-visible:ring-3 focus-visible:ring-ring/50 sm:px-7"
        >
          <ShieldCheck aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="font-semibold">{tAdmin('settingsLink.title')}</span>
            <span className="text-sm text-muted-foreground">{tAdmin('settingsLink.description')}</span>
          </span>
          <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
        </Link>
      )}
    </>
  )
}
