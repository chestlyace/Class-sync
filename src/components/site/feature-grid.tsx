import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { FEATURE_SLUGS, type FeatureSlug } from '@/lib/site/features'
import { cn } from '@/lib/utils'
import { REVEAL, REVEAL_RISE } from './reveal'

/* The small screens' parts (prototype: .fviz and its children). */
const big = 'font-display text-[54px] leading-[0.86] tracking-[0.04em]'
const row = 'flex items-center justify-between gap-2'
const option = 'rounded-[9px] border-[1.5px] border-site-screen-line px-2.5 py-1.5'
const accentFill = 'bg-site-accent text-site-on-accent'

/** A progress line; the bar fills the rest of its width while the tile is hovered. */
function Line({ width }: { width: number }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-[6px] bg-site-screen-line">
      <i
        className="block h-full origin-left scale-x-[0.82] rounded-[6px] bg-site-accent transition-transform duration-700 ease-site group-hover:scale-x-100 motion-reduce:transition-none"
        style={{ width: `${width}%` }}
      />
    </div>
  )
}

/**
 * "Everything a class needs": one tile per feature, in the order the class day plays them. Each
 * tile has a small screen from the feature (decoration, hidden from assistive technology), its
 * time and name, what it does, three facts, and leads to the feature's page: the name is the
 * tile's one link, stretched over the whole tile.
 */
export async function FeatureGrid() {
  const t = await getTranslations('site.home.grid')
  const tf = await getTranslations('site.features')

  // A small piece of each feature's real screen (the prototype's VIZ).
  const viz: Record<FeatureSlug, ReactNode> = {
    attendance: (
      <>
        <span className={big}>{t('attendance.viz.code')}</span>
        <Line width={64} />
        <div className={row}>
          <span>{t('attendance.viz.enter')}</span>
          <b>{t('attendance.viz.count')}</b>
        </div>
      </>
    ),
    tests: (
      <>
        <div className={row}>
          <b>{t('tests.viz.progress')}</b>
          <span>{t('tests.viz.timer')}</span>
        </div>
        <span className={option}>{t('tests.viz.o1')}</span>
        <span className={cn(option, 'border-site-accent bg-site-accent/7 font-semibold')}>{t('tests.viz.o2')}</span>
        <span className={option}>{t('tests.viz.o3')}</span>
      </>
    ),
    marking: (
      <>
        <div className={row}>
          <span className={big}>{t('marking.viz.mark')}</span>
          <span className="rounded-full bg-site-chip-bg px-[0.7em] py-[0.15em] text-[0.85em] font-semibold text-site-chip-ink">
            {t('marking.viz.chip')}
          </span>
        </div>
        <span>{t('marking.viz.why')}</span>
        <div className={row}>
          <span className={cn('rounded-full px-3 py-[5px] font-semibold', accentFill)}>{t('marking.viz.confirm')}</span>
          <span>{t('marking.viz.pick')}</span>
        </div>
      </>
    ),
    ca: (
      <>
        <div className={row}>
          <span className={big}>{t('ca.viz.score')}</span>
          <span>{t('ca.viz.outOf')}</span>
        </div>
        <Line width={100} />
        <Line width={75} />
        <Line width={80} />
        <Line width={80} />
      </>
    ),
    revision: (
      <>
        <b>{t('revision.viz.eyebrow')}</b>
        <span className={cn(option, 'border-site-bad-line bg-site-bad-bg')}>{t('revision.viz.o1')}</span>
        <span className={cn(option, 'border-site-ok-line bg-site-ok-bg font-semibold')}>{t('revision.viz.o2')}</span>
        <span>{t('revision.viz.note')}</span>
      </>
    ),
    assistant: (
      <>
        <span className={cn('self-end rounded-[12px_12px_4px_12px] px-[11px] py-[7px]', accentFill)}>
          {t('assistant.viz.prompt')}
        </span>
        <span>{t('assistant.viz.reply')}</span>
        <span className="rounded-[10px] border-[1.5px] border-dashed border-site-draft-line px-2.5 py-[7px] font-semibold">
          {t('assistant.viz.draft')}
        </span>
      </>
    ),
  }

  return (
    <section id="features" aria-labelledby="features-title" className="scroll-mt-[74px]">
      <div className="mx-auto max-w-[1180px] py-[clamp(72px,10vw,128px)] pr-[max(16px,env(safe-area-inset-right,0px))] pl-[max(16px,env(safe-area-inset-left,0px))]">
        <h2
          id="features-title"
          {...REVEAL}
          className={cn('m-0 font-display text-[clamp(44px,6.6vw,92px)] leading-[0.9] font-normal text-balance', REVEAL_RISE)}
        >
          {t('title')}
        </h2>
        <ul className="mt-11 grid grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] gap-5">
          {FEATURE_SLUGS.map((slug) => (
            <li
              key={slug}
              data-feature-tile={slug}
              {...REVEAL}
              className={cn(
                'group relative flex flex-col gap-3 rounded-[26px] bg-muted p-7 hover:-translate-y-[5px] has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-[3px] has-[a:focus-visible]:outline-site-accent-text',
                REVEAL_RISE,
              )}
            >
              <div
                aria-hidden="true"
                className="flex h-[158px] flex-col justify-center gap-2 overflow-hidden rounded-2xl bg-site-screen px-[18px] py-4 text-[12.5px] leading-[1.35] text-site-screen-ink"
              >
                {viz[slug]}
              </div>
              <span className="font-mono text-xs font-semibold text-muted-foreground">{tf(`${slug}.time`)}</span>
              <h3 className="m-0 font-display text-[46px] leading-[0.9] font-normal">
                <Link
                  href={`/features/${slug}`}
                  className="outline-none after:absolute after:inset-0 after:rounded-[26px] after:content-['']"
                >
                  {tf(`${slug}.name`)}
                </Link>
              </h3>
              <p className="m-0 text-muted-foreground">{tf(`${slug}.sub`)}</p>
              <ul className="mt-1 grid gap-[7px] text-[15px] font-medium">
                <li>{t(`${slug}.facts.f1`)}</li>
                <li>{t(`${slug}.facts.f2`)}</li>
                <li>{t(`${slug}.facts.f3`)}</li>
              </ul>
              <span aria-hidden="true" className="mt-auto pt-3 font-semibold text-site-accent-text">
                {t('go')}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
