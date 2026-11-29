'use client'

import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useLayoutEffect, useMemo, useRef, type CSSProperties, type ReactNode } from 'react'
import { FEATURE_SLUGS, type SceneChapter } from '@/lib/site/features'
import { trackUnits } from '@/lib/site/window'
import { reportSiteError } from '../report-error'
import { startScene } from './engine'
import { AnswerCard } from './stage/answer-card'
import { AnswerViews } from './stage/answer-views'
import { CaCard } from './stage/ca-card'
import { CaView } from './stage/ca-view'
import { ChatCard } from './stage/chat-card'
import { CaptionList, Captions } from './stage/captions'
import { CheckInApp } from './stage/check-in-app'
import { collectStageEls } from './stage/els'
import { ExcelFile } from './stage/excel-file'
import { Laptop } from './stage/laptop'
import { LaptopCa } from './stage/laptop-ca'
import { LaptopDrafts } from './stage/laptop-drafts'
import { LaptopLive } from './stage/laptop-live'
import { LaptopMarking } from './stage/laptop-marking'
import { LaptopPractice } from './stage/laptop-practice'
import { MarkChip } from './stage/mark-chip'
import { NotesCard } from './stage/notes-card'
import { Phone } from './stage/phone'
import { PracticeViews } from './stage/practice-views'
import { Projector } from './stage/projector'
import { QuestionFlies } from './stage/question-flies'
import { Rail, ScrollCue } from './stage/rail'
import { Seats } from './stage/seats'
import { SlipCard } from './stage/slip-card'
import { OtherApp } from './stage/other-app'
import { TestApp } from './stage/test-app'
import { Wire } from './stage/wire'
import { LAPTOP_IN } from './timeline/test'
import { buildSceneText } from './timeline/text'
import './scene.css'
import './stage/projector.css'
import './stage/phone.css'
import './stage/check-in-app.css'
import './stage/laptop.css'
import './stage/screen-ui.css'
import './stage/laptop-live.css'
import './stage/laptop-marking.css'
import './stage/laptop-ca.css'
import './stage/laptop-practice.css'
import './stage/laptop-drafts.css'
import './stage/wire.css'
import './stage/test-app.css'
import './stage/other-app.css'
import './stage/answer-views.css'
import './stage/ca-view.css'
import './stage/practice-views.css'
import './stage/card.css'
import './stage/answer-card.css'
import './stage/ca-card.css'
import './stage/mark-chip.css'
import './stage/excel-file.css'
import './stage/question-flies.css'
import './stage/notes-card.css'
import './stage/chat-card.css'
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
  /**
   * The part of the class this page is about (FEATURE_CHAPTERS[slug]; the home page plays the
   * check-in): the stage's accessible label, the captions the still layout lists and assistive
   * technology reads, and the list under a frozen frame.
   */
  chapter?: SceneChapter
}

/**
 * The class played by scrolling: a projector, a student's phone and the room. The server renders
 * the still layout (also what shows with JavaScript off, or reduced motion without `frozenAt`);
 * after mount, when motion is allowed, the stage pins and scroll plays `window` of the master
 * timeline (engine.ts). With reduced motion and `frozenAt`, it shows that one moment instead.
 */
export function ClassScene({ window: timeWindow, hero, frozenAt, chapter = 'checkIn' }: ClassSceneProps) {
  const t = useTranslations('site')
  const router = useRouter()
  const rootRef = useRef<HTMLElement>(null)
  const [from, to] = timeWindow
  // The translated strings applyState writes while the class plays; a new locale (a new `t`)
  // builds them again, which restarts the engine with them.
  const text = useMemo(() => buildSceneText((key, values) => t(`scene.${key}`, values)), [t])
  const hasHero = hero != null
  const underNav = hasHero

  // A layout effect, so the page has its pinned height before anything sets the scroll position:
  // it runs in the same commit, before Next's scroll handling (a layout effect of the segment
  // above, so after this one: the hash target of /#features), and on Back before the browser
  // restores the scroll position (React commits a popstate navigation inside the event).
  // If the scene cannot start (a missing element, a failing chapter), the server's still layout
  // stays and the error is reported, instead of the page giving way to the error page; a mode that
  // fails part way is undone by the engine itself.
  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) return
    try {
      return startScene(collectStageEls(root), {
        window: [from, to],
        text,
        underNav,
        onRailSelect: (index) => router.push(`/features/${FEATURE_SLUGS[index]}`),
        frozenAt,
      })
    } catch (error) {
      reportSiteError(error)
    }
  }, [from, to, text, underNav, frozenAt, router])

  return (
    <section ref={rootRef} className="cs" style={{ '--units': trackUnits(timeWindow) } as CSSProperties}>
      <div className="stage" data-cs="stage">
        {hasHero && (
          <div className="copy" data-cs="copy">
            {hero}
          </div>
        )}
        <div className="scene" role="img" aria-label={t(`scene.${chapter}.stageLabel`)}>
          <Projector />
          {/* Only a window that reaches the test loads the laptop's photo; eagerly when it is on stage from the start. */}
          <Laptop photo={to <= LAPTOP_IN ? null : from >= LAPTOP_IN ? 'eager' : 'lazy'}>
            <LaptopLive />
            <LaptopMarking />
            <LaptopCa />
            <LaptopPractice />
            <LaptopDrafts />
          </Laptop>
          <Wire />
          <Phone>
            <CheckInApp />
            <OtherApp />
            <TestApp>
              <AnswerViews />
              <CaView />
              <PracticeViews />
            </TestApp>
          </Phone>
        </div>
        <AnswerCard />
        <CaCard />
        <MarkChip />
        <SlipCard />
        <ExcelFile />
        <QuestionFlies />
        <NotesCard />
        <ChatCard />
        <Captions chapter={chapter} />
        <Seats />
        <ScrollCue label={t('home.hero.scrollCue')} />
        <Rail />
      </div>
      {frozenAt !== undefined && <CaptionList chapter={chapter} />}
    </section>
  )
}
