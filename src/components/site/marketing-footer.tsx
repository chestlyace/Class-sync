import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { Logo } from '@/components/logo'
import { HELLO_EMAIL, supportEmail } from '@/lib/contact'
import { FEATURE_SLUGS } from '@/lib/site/features'

const link =
  'rounded-sm text-site-foot-text transition-colors duration-150 hover:text-site-foot-ink focus-visible:outline-site-foot-ink'

/**
 * The public site's footer, dark in both themes: what Clasync is, the feature pages, the site's
 * other pages, contact and legal, then the logo across the full width.
 */
export async function MarketingFooter() {
  const t = await getTranslations('site.footer')
  const columns = [
    {
      key: 'features',
      links: FEATURE_SLUGS.map((slug) => ({ href: `/features/${slug}`, label: t(`links.${slug}`) })),
    },
    {
      key: 'clasync',
      links: [
        { href: '/for-schools', label: t('links.forSchools') },
        { href: '/changelog', label: t('links.whatsNew') },
        { href: '/questions', label: t('links.questions') },
      ],
    },
    {
      key: 'company',
      links: [
        { href: '/about', label: t('links.about') },
        { href: `mailto:${HELLO_EMAIL}`, label: t('links.contact') },
        { href: `mailto:${supportEmail()}`, label: t('links.support') },
      ],
    },
    {
      key: 'legal',
      links: [
        { href: '/privacy', label: t('links.privacy') },
        { href: '/terms', label: t('links.terms') },
        { href: '/security', label: t('links.security') },
      ],
    },
  ] as const

  return (
    <footer className="bg-site-foot text-site-foot-text">
      <div className="mx-auto max-w-[1180px] pl-[max(16px,env(safe-area-inset-left,0px))] pr-[max(16px,env(safe-area-inset-right,0px))] pt-[clamp(56px,8vw,96px)] pb-9">
        <div className="flex flex-wrap justify-between gap-x-16 gap-y-9">
          <p className="max-w-[340px] flex-[1_1_260px] text-[15px] text-site-foot-muted">{t('tagline')}</p>
          {/* One landmark for the four columns; each column is a headed list. */}
          <nav aria-label={t('navLabel')} className="flex flex-wrap gap-x-16 gap-y-7 text-[15px]">
            {columns.map((column) => (
              <div key={column.key} className="grid content-start gap-[11px]">
                <h2 id={`site-footer-${column.key}`} className="text-[15px] font-bold text-site-foot-ink">
                  {t(`columns.${column.key}`)}
                </h2>
                <ul aria-labelledby={`site-footer-${column.key}`} className="grid gap-[11px]">
                  {column.links.map(({ href, label }) => (
                    <li key={href}>
                      {href.startsWith('/') ? (
                        <Link href={href} className={link}>
                          {label}
                        </Link>
                      ) : (
                        <a href={href} className={link}>
                          {label}
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <Logo className="mt-[clamp(40px,6vw,76px)] h-auto w-full text-site-foot-ink" />
        <div className="mt-12 flex flex-wrap justify-between gap-x-6 gap-y-2.5 text-sm text-site-foot-muted">
          <span>{t('copyright', { year: new Date().getFullYear() })}</span>
          <span>{t('languages')}</span>
        </div>
      </div>
    </footer>
  )
}
