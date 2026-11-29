import { getTranslations } from 'next-intl/server'
import type { FeatureSlug } from '@/lib/site/features'
import { cn } from '@/lib/utils'
import { NextFeature } from './next-feature'
import { REVEAL, REVEAL_RISE } from './reveal'

/**
 * "What you get." under the scene (prototype 493-494, 573-578 and 1274-1276): the feature's points
 * as titled paragraphs in columns of at least 260px, then the way to the next feature. The heading
 * rises into place like the home page's (wrap the page in RevealOnScroll).
 */
export async function FeaturePoints({ slug }: { slug: FeatureSlug }) {
  const t = await getTranslations('site.features')
  // p1..pN, in order (their number differs per feature; messages.test.ts checks the numbering).
  const points = Object.keys(t.raw(`${slug}.points`) as Record<string, unknown>)
  return (
    <section aria-labelledby="feature-points-title">
      <div className="mx-auto max-w-[1180px] py-[clamp(72px,10vw,128px)] pr-[max(16px,env(safe-area-inset-right,0px))] pl-[max(16px,env(safe-area-inset-left,0px))]">
        <h2
          id="feature-points-title"
          {...REVEAL}
          className={cn('m-0 font-display text-[clamp(44px,6.6vw,92px)] leading-[0.9] font-normal text-balance', REVEAL_RISE)}
        >
          {t('shared.whatYouGet')}
        </h2>
        <ul className="m-0 mt-9 grid list-none grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] gap-x-12 p-0">
          {points.map((key) => (
            <li key={key} className="border-t border-border py-[22px]">
              <h3 className="m-0 mb-1.5 text-[19px] font-bold">{t(`${slug}.points.${key}.title`)}</h3>
              <p className="m-0 text-base text-muted-foreground">{t(`${slug}.points.${key}.body`)}</p>
            </li>
          ))}
        </ul>
        <NextFeature slug={slug} />
      </div>
    </section>
  )
}
