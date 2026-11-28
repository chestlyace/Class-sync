import type { gsap } from 'gsap'
import type { Layout } from '../layout'
import type { CaptionId } from './captions'

export type { Layout }

/**
 * The DOM elements the timeline animates and `applyState` writes to, found once in the rendered
 * stage (stage/els.ts). Later chapters add their elements here and in `collectStageEls`.
 */
export type StageEls = {
  /** The track: the scene's root, which gets `data-pinned` in pinned mode. */
  root: HTMLElement
  stage: HTMLElement
  /** The hero slot, when the page passes one. */
  copy: HTMLElement | null
  projector: HTMLElement
  projectorSheet: HTMLElement
  projectorPull: HTMLElement
  codeGlyphs: HTMLElement[]
  /** The draining bar under the code; each lap rotates the code while the page is at the top. */
  codeBar: HTMLElement
  countRoll: HTMLElement
  phone: HTMLElement
  phoneTilt: HTMLElement
  glass: HTMLElement
  sheen: HTMLElement
  statusTime: HTMLElement
  checkInApp: HTMLElement
  checkInForm: HTMLElement
  typedKeys: HTMLElement[]
  checkInButton: HTMLElement
  checkedIn: HTMLElement
  tick: SVGPathElement
  tap: HTMLElement
  captions: Record<CaptionId, HTMLElement>
  clock: HTMLElement
  seats: HTMLElement
  /** The seats of the students who check in (they light up). */
  seatsOn: HTMLElement[]
  cue: HTMLElement
  rail: HTMLElement
  railFill: HTMLElement
  railItems: HTMLElement[]
}

/**
 * Translated strings that `applyState` writes while the timeline plays. Check-in writes none (only
 * clock digits and classes); later chapters add their keys here and fill them in class-scene.tsx.
 */
export type SceneText = Readonly<Record<never, string>>

/**
 * One chapter of the class: adds its tweens to the master timeline at the prototype's absolute
 * times. `layout` is refreshed in place before every rebuild, so read it inside function-based
 * values (`x: () => layout.f1.x`), never at build time.
 */
export type Chapter = (tl: gsap.core.Timeline, els: StageEls, layout: Layout) => void

/** Everything on the stage that depends on the moment, derived from timeline time alone. */
export type ApplyState = (t: number, els: StageEls, text: SceneText) => void
