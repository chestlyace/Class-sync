import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { AppNav } from '@/components/app-nav/app-nav'
import { Logo } from '@/components/logo'
import { buttonVariants } from '@/components/ui/button'
import { isPreviewDeployment } from '@/server/core/config'
import type { SessionUser } from '@/server/core/context'
import { LanguageSwitcher } from './language-switcher'

type Section = { href: string; label: string }

/**
 * Floating pill nav with the EN/FR toggle for signed-out visitors; a signed-in user gets the app's
 * own nav (AppNav). `sections` adds in-page links and a "Get started" button (landing page).
 */
export async function SiteNav({
  user,
  sections,
  unread = 0,
}: {
  user: SessionUser | null
  sections?: Section[]
  /** The Inbox count, when the page already has it (the signed-in layout). */
  unread?: number
}) {
  if (user) return <AppNav user={user} unread={unread} />
  const t = await getTranslations()
  return (
    <header className="sticky top-0 z-40 px-4 pt-3 sm:pt-5">
      <nav
        aria-label={t('nav.main')}
        className="mx-auto flex max-w-5xl items-center justify-between gap-2 rounded-full border bg-background/90 py-1 pr-1 pl-5 backdrop-blur"
      >
        <Link href="/" className="inline-flex rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <Logo className="h-[22px]" title={t('common.appName')} />
        </Link>
        {isPreviewDeployment() && (
          <span className="mr-auto rounded-full border px-2 font-mono text-[11px] tracking-[0.08em] text-muted-foreground uppercase">
            {t('nav.staging')}
          </span>
        )}
        {sections && (
          <ul
            aria-label={t('landing.nav.sections')}
            className="hidden items-center gap-1 font-mono text-xs font-medium tracking-[0.08em] uppercase lg:flex"
          >
            {sections.map(({ href, label }) => (
              <li key={href}>
                <a
                  href={href}
                  className="inline-flex h-10 items-center rounded-full px-3.5 text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {label}
                </a>
              </li>
            ))}
          </ul>
        )}
        <div className="flex items-center gap-1">
          <LanguageSwitcher />
          {sections ? (
            <>
              {/* max-sm:hidden, not hidden + sm:inline-flex: the button's own inline-flex would win over a plain `hidden`. */}
              <Link href="/sign-in" className={buttonVariants({ variant: 'ghost', className: 'max-sm:hidden' })}>
                {t('nav.signIn')}
              </Link>
              <Link href="/sign-up" className={buttonVariants({ variant: 'contrast' })}>
                {t('landing.nav.getStarted')}
              </Link>
            </>
          ) : (
            <Link href="/sign-in" className={buttonVariants({ variant: 'outline' })}>
              {t('nav.signIn')}
            </Link>
          )}
        </div>
      </nav>
    </header>
  )
}
