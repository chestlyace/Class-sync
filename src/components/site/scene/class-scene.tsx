'use client'

import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useEffect, useMemo, useRef, type CSSProperties, type ReactNode } from 'react'
import { FEATURE_SLUGS } from '@/lib/site/features'
import { trackUnits } from '@/lib/site/window'
import { startScene } from './engine'
import { Captions } from './stage/captions'
import { CheckInApp } from './stage/check-in-app'
import { collectStageEls } from './stage/els'
import { Phone } from './stage/phone'
import { Projector } from './stage/projector'
import { Rail, ScrollCue } from './stage/rail'
import { Seats } from './stage/seats'
import type { SceneText } from './timeline/types'
import './scene.css'
import './stage/projector.css'
import './stage/phone.css'
import './stage/check-in-app.css'
import './stage/seats.css'
import './stage/rail.css'

type ClassSceneProps = {
  /** The stretch of the class timeline this page plays (HOME_WINDOW, FEATURES[slug].window). */
  window: readonly [number, number]
  /**
   * The home page's hero (headline, lede, buttons), rendered by the page on the server. It sits on
   * the stage and steps aside as the class starts. A scene with a hero is the top of its page: in
   * pinned mode it slides up under the sticky nav. `null`/`undefined` mean no hero (no pull).
   */
  hero?: ReactNode
  /**
   * Feature pages (FEATURES[slug].poster): with reduced motion, after mount, show one still frame at
   * this timeline time, laid out as in pinned mode but in the page flow and following nothing
   * (engine.ts). Without it, reduced motion keeps the server's still layout (the home page).
   */
  frozenAt?: number
}

/**
 * The class played by scrolling: a projector, a student's phone and the room. The server renders
 * the still layout (also what shows with JavaScript off, or reduced motion without `frozenAt`);
 * after mount, when motion is allowed, the stage pins and scroll plays `window` of the master
 * timeline (engine.ts). With reduced motion and `frozenAt`, it shows that one moment instead.
 */
export function ClassScene({ window: timeWindow, hero, frozenAt }: ClassSceneProps) {
  const t = useTranslations('site')
  const router = useRouter()
  const rootRef = useRef<HTMLElement>(null)
  const [from, to] = timeWindow
  // Check-in writes no translated text while it plays; later chapters fill this from `t`.
  const text = useMemo<SceneText>(() => ({}), [])
  const hasHero = hero != null
  const underNav = hasHero

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    return startScene(collectStageEls(root), {
      window: [from, to],
      text,
      underNav,
      onRailSelect: (index) => router.push(`/features/${FEATURE_SLUGS[index]}`),
      frozenAt,
    })
  }, [from, to, text, underNav, frozenAt, router])

  return (
    <section ref={rootRef} className="cs" style={{ '--units': trackUnits(timeWindow) } as CSSProperties}>
      <div className="stage" data-cs="stage">
        {hasHero && (
          <div className="copy" data-cs="copy">
            {hero}
          </div>
        )}
        <div className="scene" role="img" aria-label={t('scene.shared.stageLabel')}>
          <Projector />
          <Phone>
            <CheckInApp />
          </Phone>
        </div>
        <Captions />
        <Seats />
        <ScrollCue label={t('home.hero.scrollCue')} />
        <Rail />
      </div>
    </section>
  )
}
