import type { gsap } from 'gsap'
import type { Layout } from '../layout'
import type { CaptionId } from './captions'
import type { SceneText } from './text'

export type { Layout, SceneText }

/**
 * The DOM elements the timeline animates and `applyState` writes to, found once in the rendered
 * stage (stage/els.ts). Later chapters add their elements here and in `collectStageEls`.
 */
export type StageEls = {
  /**
   * The track: the scene's root. The engine sets `data-staged` on it for the staged stage layout,
   * with `data-pinned` in pinned mode (motion allowed) or `data-frozen` for a frozen frame (reduced
   * motion on a feature page); none of them in the still layout.
   */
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
  /** The captions' box (the clock and every caption). */
  caps: HTMLElement
  captions: Record<CaptionId, HTMLElement>
  clock: HTMLElement
  seats: HTMLElement
  /** The seats of the students who check in (they light up). */
  seatsOn: HTMLElement[]
  cue: HTMLElement
  rail: HTMLElement
  railFill: HTMLElement
  railItems: HTMLElement[]

  // The test (08:20): the lecturer's laptop, the link, and the test on her phone.
  laptop: HTMLElement
  laptopScreen: HTMLElement
  laptopDark: HTMLElement
  /** The lecturer's cursor on the laptop's screen. */
  cursor: SVGSVGElement
  startButton: HTMLElement
  laptopTimer: HTMLElement
  workingCount: HTMLElement
  handedInCount: HTMLElement
  /** Her row first, then two classmates: status, answers and exits change. */
  liveRows: HTMLElement[]
  wire: SVGSVGElement
  wireBase: SVGPathElement
  wirePulse: SVGPathElement
  wireTag: HTMLElement
  otherApp: HTMLElement
  testApp: HTMLElement
  testTimer: HTMLElement
  testProgress: HTMLElement
  questionBody: HTMLElement
  questionNumber: HTMLElement
  questionText: HTMLElement
  options: HTMLElement[]
  sync: HTMLElement
  syncText: HTMLElement
  nextButton: HTMLElement
  /** The notice that drops in at the top of the test (offline, back, exit, a notification). */
  net: HTMLElement

  // Marking (09:00): the laptop's marking and results screens, her answer on the phone, the card.
  markCard: HTMLElement
  markProgress: HTMLElement
  markBar: HTMLElement
  markConfirm: HTMLElement
  releaseButton: HTMLElement
  releaseNote: HTMLElement
  /** Her answer on the phone, where the answer card starts. */
  answerView: HTMLElement
  answerGate: HTMLElement
  answerCard: HTMLElement
  answerCardIn: HTMLElement
  /** The part of the card that opens once it reaches the laptop. */
  answerMore: HTMLElement
  answerWho: HTMLElement
  guideItems: HTMLElement[]
  suggestion: HTMLElement
  suggestionChip: HTMLElement
  comment: HTMLElement
  commentBox: HTMLElement
  commentTyped: HTMLElement
  cardActions: HTMLElement
  cardConfirm: HTMLElement
  /** The card's own cursor (the lecturer's, over the card). */
  cardCursor: SVGSVGElement

  // The CA (09:10), and later chapters: grouped by chapter.
  ca: CaEls
  revision: RevisionEls
  assistant: AssistantEls
}

/** The assistant chapter: the chat with the lecturer's own assistant, and the draft it leaves. */
export type AssistantEls = {
  chatGate: HTMLElement
  chat: HTMLElement
  chatIn: HTMLElement
  prompt: HTMLElement
  /** The three things the assistant does, shown one after another. */
  tools: HTMLElement[]
  reply: HTMLElement
  replyText: HTMLElement
  draft: HTMLElement
  /** On the laptop's tests screen: the catch-up test it drafted. */
  catchUpButton: HTMLElement
  catchUpNote: HTMLElement
}

/** The revision chapter: the test turned into practice, practice on her phone, her notes. */
export type RevisionEls = {
  /** On the laptop's practice screen. */
  practiceButton: HTMLElement
  questionsGate: HTMLElement
  /** The three questions that fly from the laptop to her phone. */
  questions: HTMLElement[]
  /** The practice question's options on her phone, and the explanation. */
  options: HTMLElement[]
  feedback: HTMLElement
  notesGate: HTMLElement
  notesCard: HTMLElement
  notesCardIn: HTMLElement
  searchTyped: HTMLElement
  /** The words the search finds in her notes. */
  searchHit: HTMLElement
}

/** The CA chapter: her CA card, her mark flying into it, the slipping student, the Excel file. */
export type CaEls = {
  /** Her released mark on the phone (16 / 20), where the flying mark starts. */
  resultMark: HTMLElement
  gate: HTMLElement
  card: HTMLElement
  cardIn: HTMLElement
  total: HTMLElement
  /** Her CA lines: attendance, assignments, tests, participation. */
  rows: HTMLElement[]
  testsBar: HTMLElement
  testsValue: HTMLElement
  testsNote: HTMLElement
  participationBar: HTMLElement
  participationValue: HTMLElement
  /** The +1 button beside her name. */
  plus: HTMLElement
  /** The card's own cursor. */
  cursor: SVGSVGElement
  chipGate: HTMLElement
  chip: HTMLElement
  slipGate: HTMLElement
  slip: HTMLElement
  excelGate: HTMLElement
  excel: HTMLElement
  /** On the laptop's CA screen. */
  exportButton: HTMLElement
}

/**
 * One chapter of the class: adds its tweens to the master timeline at the prototype's absolute
 * times. `layout` is refreshed in place before every rebuild, so read it inside function-based
 * values (`x: () => layout.f1.x`), never at build time. A chapter may return a function that
 * places what is not tweened (the wire's curve): the engine runs it after the chapters are built
 * and again on every re-layout.
 */
export type Chapter = (tl: gsap.core.Timeline, els: StageEls, layout: Layout) => void | (() => void)

/** One chapter's part of `applyState`: what it shows at time t (state.ts composes them). */
export type ChapterState = (t: number, els: StageEls, text: SceneText) => void

/** Everything on the stage that depends on the moment, derived from timeline time alone. */
export type ApplyState = (t: number, els: StageEls, text: SceneText) => void
