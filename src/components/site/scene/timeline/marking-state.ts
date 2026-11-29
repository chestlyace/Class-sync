import { CONFIRMED_AFTER, CONFIRMED_BEFORE, HERE } from '../stage/data'
import { setStyle, setText, toggle } from './helpers'
import { inRanges, typedAt, type Range, type Step } from './steps'
import type { NoticeKind } from './test-state'
import type { ChapterState, SceneText } from './types'

/** The lecturer confirms her mark, and releases the results. */
const CONFIRMED = 25.3
const RELEASED = 27.2

/** Her answer lifts off the phone (the answer behind it fades). */
const LIFTED: Range = [21.0, 21.9]
/** The laptop works out the suggested mark (shimmer). */
const THINKING: Range = [20.4, 23.1]
/**
 * The answer card, and its cursor, are on the stage. The prototype opened the card's gate at 20.96,
 * a moment before the card is placed (21.0), which showed it unplaced at the stage's top left.
 */
const CARD: Range = [21.0, 26.25]
const CARD_CURSOR: Range = [23.68, 25.62]
/** The card says "Your answer" until it turns over on its way (flip at 21.36 to 21.63). */
const CARD_NAMED = 21.45
/** The guide's lines tick one after another from here. */
const GUIDE_FROM = 22.3
const GUIDE_STEP = 0.3
/** The comment is typed in, with the box in focus around it. */
const TYPING: Range = [24.0, 24.9]
const COMMENT_FOCUS: Range = [23.95, 25.05]

/** Her phone: her answer waiting, back to "Handed in", then her released result. */
export const MARKING_PHONE_VIEWS: readonly Step<string>[] = [
  [20.3, 'ans'],
  [21.9, 'done'],
  [28.2, 'result'],
]
/** The laptop: marking the short answers, then the results. */
export const MARKING_LAPTOP_SCREENS: readonly Step<string>[] = [
  [20.5, 'mark'],
  [25.6, 'release'],
]
/** The lecturer's cursor goes to Release results. */
export const MARKING_CURSOR: readonly Range[] = [[26.68, 27.75]]
/** The results notification on her phone. */
export const MARKING_NOTICES: ReadonlyArray<readonly [Range, NoticeKind]> = [[[27.55, 28.2], 'note']]
export function markingNoticeText(kind: NoticeKind, text: SceneText): string | null {
  return kind === 'note' ? text.marking.notification : null
}

/** The confirmed share of the class on the marking screen's bar (count out of HERE). */
export function confirmedBar(count: number): string {
  return `${((count / HERE) * 100).toFixed(4)}%`
}

/** Marking on the laptop, on the card and on her phone at time t (prototype `state(t)`, marking lines). */
export const markingState: ChapterState = (t, els, text) => {
  const m = text.marking
  const confirmed = t >= CONFIRMED
  toggle(els.testApp, 'lifted', inRanges(t, [LIFTED]))

  // The laptop's marking screen.
  toggle(els.markCard, 'think', inRanges(t, [THINKING]))
  setText(els.markProgress, m.progress[confirmed ? 1 : 0])
  setStyle(els.markBar, 'width', confirmedBar(confirmed ? CONFIRMED_AFTER : CONFIRMED_BEFORE))
  setText(els.markConfirm, confirmed ? m.confirmed : m.confirm)
  toggle(els.markConfirm, 'done', confirmed)

  // The answer card.
  toggle(els.answerGate, 'live', inRanges(t, [CARD]))
  toggle(els.cardCursor, 'live', inRanges(t, [CARD_CURSOR]))
  setText(els.answerWho, t < CARD_NAMED ? m.yourAnswer : m.student)
  els.guideItems.forEach((li, i) => toggle(li, 'on', t >= GUIDE_FROM + i * GUIDE_STEP))
  setText(els.commentTyped, typedAt(m.comment, t, TYPING[0], TYPING[1]))
  toggle(els.commentBox, 'focus', inRanges(t, [COMMENT_FOCUS]))
  setText(els.cardConfirm, confirmed ? m.cardConfirmed : m.cardConfirm)
  toggle(els.cardConfirm, 'done', confirmed)
  setText(els.suggestionChip, confirmed ? m.confirmedByYou : m.suggested)
  toggle(els.suggestionChip, 'good', confirmed)

  // The results, released.
  const released = t >= RELEASED
  toggle(els.releaseButton, 'done', released)
  setText(els.releaseButton, released ? m.release.released : m.release.button)
  setText(els.releaseNote, released ? m.release.told : m.release.waiting)
}
