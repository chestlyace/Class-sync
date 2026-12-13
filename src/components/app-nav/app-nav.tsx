import { KeyRound } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { BackLink } from '@/components/back-link'
import { Logo } from '@/components/logo'
import { buttonVariants } from '@/components/ui/button'
import { isPreviewDeployment } from '@/server/core/config'
import type { SessionUser } from '@/server/core/context'
import { AccountMenu } from './account-menu'
import { NewMenu } from './new-menu'
import { BottomPlaces, TopPlaces } from './places'
import { Search } from './search'

/**
 * The signed-in shell: a pill as wide as what it holds, with the places (Today, Courses, Schedule,
 * Inbox), New or Join a class, and the account menu. Phones get the places in a bottom pill.
 */
export async function AppNav({ user, unread }: { user: SessionUser; unread: number }) {
  const t = await getTranslations('nav')
  const lecturer = user.role === 'lecturer'
  return (
    <>
      <header className="sticky top-0 z-40 px-3 pt-3 sm:px-4 sm:pt-4">
        <nav
          aria-label={t('main')}
          className="mx-auto flex h-14 w-full max-w-5xl items-center gap-1.5 rounded-full border bg-popover/95 py-1 pr-2 pl-5 backdrop-blur md:w-fit"
        >
          <Link
            href="/dashboard"
            className="mr-auto inline-flex rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:mr-2.5"
          >
            <Logo className="h-[22px]" title={t('homeLabel')} />
          </Link>
          {isPreviewDeployment() && (
            <span className="rounded-full border px-2 font-mono text-[11px] tracking-[0.08em] text-muted-foreground uppercase">
              {t('staging')}
            </span>
          )}
          <BackLink />
          <TopPlaces role={user.role} unread={unread} />
          <span aria-hidden="true" className="mx-1.5 hidden h-5.5 w-px bg-border md:block" />
          <div className="flex items-center gap-1.5">
            <Search role={user.role} />
            {lecturer ? (
              <NewMenu />
            ) : (
              <Link
                href="/join"
                data-tour="join-class"
                className={buttonVariants({ variant: 'outline', className: 'max-md:size-10 max-md:px-0' })}
              >
                <KeyRound aria-hidden="true" data-icon="inline-start" />
                <span className="max-md:sr-only">{t('joinClass')}</span>
              </Link>
            )}
            <AccountMenu name={user.name} email={user.email} />
          </div>
        </nav>
      </header>
      <BottomPlaces role={user.role} unread={unread} label={t('main')} />
    </>
  )
}
