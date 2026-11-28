import { ArrowRight } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import { siteButton, siteButtonGhost, siteButtonPrimary } from './button-classes'
import './home-hero.css'

/**
 * The home page's hero, passed to the class scene, which places it (`.copy`): the three-line
 * headline, the lede, the two buttons and the fine print. While the scene is pinned (its root
 * carries data-pinned) on a screen under 900px, the lede's second sentence and the fine print step
 * aside and the buttons stay on one row (`max-[899.98px]:in-data-pinned:`).
 */
export async function HomeHero() {
  const t = await getTranslations('site.home.hero')
  return (
    <>
      {/* The spaces between the lines keep the words apart for screen readers and in the text. */}
      <h1 className="home-hero m-0 font-display text-[clamp(52px,min(8.4vw,16vh),132px)] leading-[0.88] font-normal tracking-[0.004em]">
        <span className="line">
          <span>{t('line1')}</span>
        </span>{' '}
        <span className="line">
          <span className="text-site-accent-text">{t('line2')}</span>
        </span>{' '}
        <span className="line">
          <span className="text-site-accent-text">{t('line3')}</span>
        </span>
      </h1>
      <p className="m-0 max-w-[30em] text-[clamp(16px,1.35vw,19px)] max-[899.98px]:text-[15px]">
        {t('lede')}
        <span className="max-[899.98px]:in-data-pinned:hidden"> {t('ledeMore')}</span>
      </p>
      <div className="flex flex-wrap gap-3 max-[899.98px]:in-data-pinned:flex-nowrap max-[899.98px]:in-data-pinned:gap-2">
        <Link href="/sign-up" className={cn(siteButton, siteButtonPrimary)}>
          {t('lecturerCta')}
          <ArrowRight aria-hidden="true" className="size-[18px]" />
        </Link>
        <Link href="/sign-up" className={cn(siteButton, siteButtonGhost)}>
          {t('studentCta')}
        </Link>
      </div>
      <p className="m-0 text-sm text-muted-foreground max-[899.98px]:in-data-pinned:hidden">{t('fine')}</p>
    </>
  )
}
