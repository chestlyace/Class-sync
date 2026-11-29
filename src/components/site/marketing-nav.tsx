import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { LanguageSwitcher } from '@/components/language-switcher'
import { Logo } from '@/components/logo'
import { FEATURE_SLUGS } from '@/lib/site/features'
import { FeaturesMenu } from './features-menu'
import { ThemeToggle } from './theme-toggle'

/** A nav link with the prototype's hover underline, drawn from the left. */
const underline =
  "relative py-1.5 after:absolute after:inset-x-0 after:bottom-0 after:h-[1.5px] after:origin-left after:scale-x-0 after:bg-current after:transition-transform after:duration-200 after:ease-site after:content-[''] hover:after:scale-x-100 motion-reduce:after:transition-none"
/** The near-black pill: Get started, or Dashboard once signed in. */
const darkPill =
  'inline-flex min-h-11 shrink-0 items-center justify-center rounded-full bg-foreground px-5 text-sm font-semibold whitespace-nowrap text-background transition-transform duration-150 ease-site active:scale-[0.97] motion-reduce:transition-none'
/**
 * The EN/FR switch as the prototype draws it: two segments on a grey pill, the current one raised.
 * In the phone menu the buttons keep LanguageSwitcher's 44 px touch target; the pill's are smaller.
 */
const languagePill =
  'rounded-full bg-muted p-[3px] [&_button]:px-2.5 [&_button[aria-pressed=true]]:bg-background [&_button[aria-pressed=true]]:shadow-[0_1px_2px_var(--site-shadow)]'
const languagePillCompact = `${languagePill} [&_button]:h-[30px] [&_button]:min-w-0`

/**
 * The public site's floating pill: logo, Features menu, For schools, EN/FR, the theme toggle and
 * the sign-in links (one Dashboard link when signed in). Phone first: the pill shows the logo, the
 * menu button and the theme toggle, and the rest sits in the menu. The full pill appears from
 * 1000 px (`min-[1000px]:`, the same breakpoint as features-menu.tsx; keep the two in step), the
 * width the French labels need.
 */
export async function MarketingNav({ signedIn }: { signedIn: boolean }) {
  const t = await getTranslations('site')

  const items = [
    ...FEATURE_SLUGS.map((slug) => ({
      href: `/features/${slug}`,
      tag: t(`features.${slug}.time`),
      name: t(`features.${slug}.name`),
      hint: t(`features.${slug}.title`),
    })),
    { href: '/for-schools', tag: t('nav.schoolsTag'), name: t('nav.forSchools'), hint: t('nav.schoolsHint') },
  ]

  const account = signedIn ? (
    <Link href="/dashboard" className={darkPill}>
      {t('nav.dashboard')}
    </Link>
  ) : (
    <>
      <Link href="/sign-in" className="shrink-0 rounded-full px-3 py-2.5 text-sm font-semibold whitespace-nowrap">
        {t('nav.signIn')}
      </Link>
      <Link href="/sign-up" className={darkPill}>
        {t('nav.getStarted')}
      </Link>
    </>
  )

  return (
    // data-site-header: the class scene measures this sticky header to slide under it (scene/engine.ts).
    <header
      data-site-header=""
      className="pointer-events-none sticky top-0 z-50 flex justify-center pl-[max(16px,env(safe-area-inset-left,0px))] pr-[max(16px,env(safe-area-inset-right,0px))] pt-[calc(env(safe-area-inset-top,0px)+14px)]"
    >
      <nav
        aria-label={t('nav.main')}
        className="pointer-events-auto relative flex items-center gap-2 rounded-full border bg-site-nav py-[7px] pr-[7px] pl-5 backdrop-blur-[16px] w-full min-[1000px]:w-auto min-[1000px]:gap-[26px]"
      >
        <Link href="/" aria-label={t('nav.home')} className="flex shrink-0 items-center rounded-md text-foreground">
          <Logo className="h-[23px]" />
        </Link>
        <div className="ml-auto flex items-center gap-6 min-[1000px]:ml-0">
          <FeaturesMenu
            items={items}
            labels={{ features: t('nav.features'), open: t('nav.openMenu'), close: t('nav.closeMenu') }}
            phoneExtras={
              <>
                <div className={languagePill}>
                  <LanguageSwitcher />
                </div>
                <div className="flex items-center gap-1">{account}</div>
              </>
            }
          />
          <Link href="/for-schools" className={`${underline} hidden text-sm font-medium whitespace-nowrap min-[1000px]:inline`}>
            {t('nav.forSchools')}
          </Link>
        </div>
        <div className="flex items-center gap-1.5">
          <div className={`${languagePillCompact} hidden min-[1000px]:block`}>
            <LanguageSwitcher />
          </div>
          <ThemeToggle />
          <div className="hidden items-center gap-1.5 min-[1000px]:flex">{account}</div>
        </div>
      </nav>
    </header>
  )
}
