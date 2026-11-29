import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { redirect } from 'next/navigation'
import { ClosingCta } from '@/components/site/closing-cta'
import { FeatureGrid } from '@/components/site/feature-grid'
import { HomeHero } from '@/components/site/home-hero'
import { RevealOnScroll } from '@/components/site/reveal-on-scroll'
import { ClassScene } from '@/components/site/scene/class-scene'
import { SchoolsBand } from '@/components/site/schools-band'
import { HOME_WINDOW } from '@/lib/site/features'
import { getSessionUser } from '@/server/auth/session'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('site.home.meta')
  // The title already names Clasync, so it skips the root layout's "· Clasync" template.
  return { title: { absolute: t('title') }, description: t('description') }
}

/**
 * The public home page: the class scene with the hero on top (scroll plays the check-in), then
 * every feature, the For schools band and the closing call to action. Signed-in visitors go
 * straight to their dashboard.
 */
export default async function Home() {
  if (await getSessionUser()) redirect('/dashboard')

  return (
    <main className="flex flex-1 flex-col">
      {/* The scene comes first: in pinned mode it slides up under the sticky nav. */}
      <ClassScene window={HOME_WINDOW} hero={<HomeHero />} />
      <RevealOnScroll>
        <FeatureGrid />
        <SchoolsBand />
        <ClosingCta />
      </RevealOnScroll>
    </main>
  )
}
