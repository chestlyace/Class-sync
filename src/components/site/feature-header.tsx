import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import type { FeatureSlug } from '@/lib/site/features'
import { cn } from '@/lib/utils'
import { siteButton, siteButtonGhost, siteButtonPrimary } from './button-classes'

/**
 * The top of a feature page (prototype 569-572 and 1273): the way back to the features ("Features ·
 * 08:00"), the title, the pitch and two buttons. The prototype's top padding clears a fixed nav;
 * here the sticky nav (74px) is in the flow above, so it is taken off, as in the scene's still
 * layout.
 */
export async function FeatureHeader({ slug }: { slug: FeatureSlug }) {
  const t = await getTranslations('site.features')
  return (
    <header className="mx-auto grid w-full max-w-[1180px] gap-[22px] pt-[calc(clamp(120px,15vw,176px)-74px)] pr-[max(16px,env(safe-area-inset-right,0px))] pb-[clamp(36px,5vw,64px)] pl-[max(16px,env(safe-area-inset-left,0px))]">
      <nav
        aria-label={t('shared.breadcrumbLabel')}
        className="flex flex-wrap items-center gap-x-[0.5ch] font-mono text-[13px] font-semibold text-muted-foreground"
      >
        {/* 44px tall to tap, without moving the line: the extra height is taken back by the margins. */}
        <Link
          href="/#features"
          className="-my-3 inline-flex min-h-11 items-center transition-colors hover:text-foreground"
        >
          {t('shared.crumb')}
        </Link>
        <span aria-hidden="true">·</span>
        <span>{t(`${slug}.time`)}</span>
      </nav>
      <h1
        className="m-0 max-w-[11em] font-display text-[clamp(52px,8.4vw,128px)] leading-[0.88] font-normal tracking-[0.004em] text-balance"
      >
        {t(`${slug}.title`)}
      </h1>
      <p className="m-0 max-w-[34em] text-[clamp(17px,1.5vw,20px)]">{t(`${slug}.sub`)}</p>
      <div className="flex flex-wrap gap-3">
        <Link href="/sign-up" className={cn(siteButton, siteButtonPrimary)}>
          {t('shared.startLecturer')}
        </Link>
        <Link href="/" className={cn(siteButton, siteButtonGhost)}>
          {t('shared.backHome')}
        </Link>
      </div>
    </header>
  )
}
