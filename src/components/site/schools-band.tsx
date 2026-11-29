import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import type { CSSProperties } from 'react'
import { HELLO_EMAIL } from '@/lib/contact'
import { cn } from '@/lib/utils'
import { siteButton } from './button-classes'
import { FanScroll } from './fan-scroll'
import { REVEAL, REVEAL_RISE } from './reveal'

const CARDS = ['c1', 'c2', 'c3', 'c4', 'c5'] as const
const FACTS = ['attendance', 'ca', 'shared'] as const

/** On the blue band the site's blue focus outline would vanish: white instead. */
const focusOnBlue = 'focus-visible:outline-site-on-accent'

type SchoolsBandProps = {
  /** h2 on the home page; h1 where the band opens the page (For schools). */
  headingLevel?: 'h1' | 'h2'
  /** The link to the For schools page; off on that page itself. */
  showPageLink?: boolean
}

/**
 * "Bring your whole department": the blue band with five class cards fanned out beside the copy,
 * a "Talk to us" email to hello@, and three facts for departments. The cards are decoration
 * (example classes), hidden from assistive technology; they open like a hand of cards as the band
 * scrolls through the screen (fan-scroll.tsx, needs no wrapper from the page).
 */
export async function SchoolsBand({ headingLevel = 'h2', showPageLink = true }: SchoolsBandProps) {
  const t = await getTranslations('site.schools')
  const Heading = headingLevel
  const mailto = `mailto:${HELLO_EMAIL}?subject=${encodeURIComponent(t('subject'))}`

  return (
    <section aria-labelledby="schools-title" className="px-[max(12px,2vw)] pt-[clamp(48px,8vw,104px)]">
      <div className="mx-auto max-w-[1320px] overflow-hidden rounded-[clamp(26px,3vw,44px)] bg-site-accent px-[clamp(22px,5vw,80px)] py-[clamp(36px,6vw,88px)] text-site-on-accent">
        <div className="flex flex-wrap items-center gap-x-16 gap-y-10">
          <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-6">
            <Heading
              id="schools-title"
              {...REVEAL}
              className={cn('m-0 font-display text-[clamp(52px,8.2vw,124px)] leading-[0.86] font-normal text-balance', REVEAL_RISE)}
            >
              {t('title')}
            </Heading>
            <p className="m-0 max-w-[30em] text-[clamp(16px,1.4vw,19px)]">{t('body')}</p>
            <div className="flex flex-wrap items-center gap-x-[22px] gap-y-3">
              <a href={mailto} className={cn(siteButton, 'bg-site-screen text-site-screen-ink', focusOnBlue)}>
                {t('talk')}
              </a>
              {showPageLink && (
                <Link
                  href="/for-schools"
                  className={cn('inline-flex min-h-11 items-center font-semibold underline underline-offset-4', focusOnBlue)}
                >
                  {t('link')}
                </Link>
              )}
            </div>
          </div>
          <FanScroll className="@container relative h-[300px] min-w-0 flex-[1_1_300px]">
            {/* The open fan is about 470px wide. Under 900px the fan has its own row, often narrower:
                scale it down in steps so all five cards stay inside the band (open or closed). */}
            <div className="absolute inset-0 max-[899.98px]:@max-[470px]:scale-[0.85] max-[899.98px]:@max-[400px]:scale-[0.72] max-[899.98px]:@max-[340px]:scale-[0.62] max-[899.98px]:@max-[292px]:scale-[0.55]">
            {CARDS.map((card, i) => (
              <div
                key={card}
                data-fan-card=""
                style={
                  {
                    '--fan-x': `${(i - 2) * 46}px`,
                    '--fan-y': `${Math.abs(i - 2) * 14}px`,
                    '--fan-r': `${(i - 2) * 9}deg`,
                  } as CSSProperties
                }
                className="absolute top-1/2 left-1/2 -mt-[70px] -ml-[105px] w-[210px] origin-[50%_120%] rounded-[18px] bg-site-screen px-[18px] py-4 text-site-screen-ink shadow-[0_18px_40px_var(--site-fan-shadow)] [transform:translate(var(--fan-x),var(--fan-y))_rotate(var(--fan-r))]"
              >
                <span className="block font-mono text-[11px] font-semibold tracking-[0.08em] text-site-screen-muted uppercase">
                  {t(`cards.${card}.level`)}
                </span>
                <b className="mt-1.5 mb-2.5 block text-[17px] leading-[1.2]">{t(`cards.${card}.name`)}</b>
                <small className="text-[13px] text-site-screen-muted">{t(`cards.${card}.meta`)}</small>
              </div>
            ))}
            </div>
          </FanScroll>
        </div>
        <ul className="mt-[clamp(36px,5vw,64px)] grid grid-cols-[repeat(auto-fit,minmax(min(220px,100%),1fr))] gap-x-10 gap-y-[26px] border-t border-site-on-accent/40 pt-7">
          {FACTS.map((fact) => (
            <li key={fact} {...REVEAL} className={REVEAL_RISE}>
              <strong className="mb-1.5 block text-lg">{t(`facts.${fact}.title`)}</strong>
              <span className="text-base">{t(`facts.${fact}.body`)}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
