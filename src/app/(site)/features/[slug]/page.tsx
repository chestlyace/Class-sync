import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { ClosingCta } from '@/components/site/closing-cta'
import { FeatureHeader } from '@/components/site/feature-header'
import { FeaturePoints } from '@/components/site/feature-points'
import { RevealOnScroll } from '@/components/site/reveal-on-scroll'
import { ClassScene } from '@/components/site/scene/class-scene'
import { FEATURE_CHAPTERS, FEATURES, FEATURE_SLUGS, isFeatureSlug } from '@/lib/site/features'

export function generateStaticParams() {
  return FEATURE_SLUGS.map((slug) => ({ slug }))
}

export async function generateMetadata({ params }: PageProps<'/features/[slug]'>): Promise<Metadata> {
  const { slug } = await params
  if (!isFeatureSlug(slug)) return {}
  const t = await getTranslations(`site.features.${slug}.meta`)
  return { title: t('title'), description: t('description') }
}

/**
 * One feature of Clasync (prototype 1265-1283): what it is, its own stretch of the class played by
 * scrolling (its poster frame with reduced motion), what you get, the next feature, and the
 * closing call to action. Signed-in visitors may read it too.
 */
export default async function FeaturePage({ params }: PageProps<'/features/[slug]'>) {
  const { slug } = await params
  if (!isFeatureSlug(slug)) notFound()

  return (
    <main className="flex flex-1 flex-col">
      <FeatureHeader slug={slug} />
      <ClassScene window={FEATURES[slug].window} frozenAt={FEATURES[slug].poster} chapter={FEATURE_CHAPTERS[slug]} />
      <RevealOnScroll>
        <FeaturePoints slug={slug} />
        <ClosingCta />
      </RevealOnScroll>
    </main>
  )
}
