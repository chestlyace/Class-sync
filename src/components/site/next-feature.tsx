import { ArrowRight } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { nextFeature, type FeatureSlug } from '@/lib/site/features'

/**
 * "Next in the class: Tests", leading to the feature after this one; the last leads back to the
 * first (prototype 577-578 and 1272-1276).
 */
export async function NextFeature({ slug }: { slug: FeatureSlug }) {
  const t = await getTranslations('site.features')
  const next = nextFeature(slug)
  return (
    <p className="m-0 mt-[52px] flex flex-wrap items-center gap-x-7 gap-y-3 text-lg font-semibold" data-next-feature>
      <span>{t('shared.nextLabel')}</span>
      {/* 44px tall to tap; the margins take the extra height back so the line keeps its place. */}
      <Link
        href={`/features/${next}`}
        className="-my-2 inline-flex min-h-11 items-center gap-1.5 text-site-accent-text"
      >
        {t(`${next}.name`)}
        <ArrowRight aria-hidden="true" className="size-[18px]" />
      </Link>
    </p>
  )
}
