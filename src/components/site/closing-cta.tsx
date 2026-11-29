import { ArrowRight } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import { siteButton, siteButtonPrimary } from './button-classes'
import { REVEAL_AT_72 } from './reveal'

/** On the dark band the site's blue focus outline is too faint: white instead. */
const focusOnDark = 'focus-visible:outline-site-foot-ink'

/**
 * Each headline line rises out of its clipped box once the band's top reaches 72% of the screen
 * (prototype 1918: yPercent 105, 0.95s power4.out = cubic-bezier(0.165, 0.84, 0.44, 1), 0.1s apart).
 */
const line = 'block overflow-hidden pt-[0.06em]'
const lineText =
  'block [transition:translate_950ms_cubic-bezier(0.165,0.84,0.44,1)] in-data-[reveal=pending]:translate-y-[105%] motion-reduce:transition-none'
/** The second line starts 0.1s later (the stagger). */
const lineTextLater =
  'block [transition:translate_950ms_cubic-bezier(0.165,0.84,0.44,1)_100ms] in-data-[reveal=pending]:translate-y-[105%] motion-reduce:transition-none'

/**
 * The closing call to action, dark like the footer it sits on: "Start with your next class.",
 * sign-up and sign-in, and what the first steps are. A line closes it off from the footer's columns.
 */
export async function ClosingCta() {
  const t = await getTranslations('site.home.cta')
  return (
    <section aria-labelledby="closing-title" {...REVEAL_AT_72} className="bg-site-foot">
      <div className="mx-auto max-w-[1180px] pt-[clamp(80px,11vw,140px)] pr-[max(16px,env(safe-area-inset-right,0px))] pl-[max(16px,env(safe-area-inset-left,0px))]">
        <div className="border-b border-site-foot-line pb-[clamp(64px,9vw,112px)]">
          <h2
            id="closing-title"
            className="m-0 font-display text-[clamp(60px,11.4vw,172px)] leading-[0.86] font-normal text-site-foot-ink"
          >
            <span className={line}>
              <span className={lineText}>{t('line1')}</span>
            </span>{' '}
            <span className={line}>
              <span className={lineTextLater}>{t('line2')}</span>
            </span>
          </h2>
          <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3.5">
            <Link href="/sign-up" className={cn(siteButton, siteButtonPrimary, focusOnDark)}>
              {t('create')}
              <ArrowRight aria-hidden="true" className="size-[18px]" />
            </Link>
            <Link
              href="/sign-in"
              className={cn(siteButton, 'border-site-foot-button-line text-site-foot-ink', focusOnDark)}
            >
              {t('signIn')}
            </Link>
            <span className="text-[15px] text-site-foot-muted">{t('note')}</span>
          </div>
        </div>
      </div>
    </section>
  )
}
