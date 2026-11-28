import { CAPTIONS, type CaptionId } from '../timeline/captions'
import type { StageEls } from '../timeline/types'

// Elements are marked in the markup with `data-cs="<name>"`; styling stays on the class names.

function one<T extends Element = HTMLElement>(root: HTMLElement, name: string): T {
  const el = root.querySelector<T>(`[data-cs="${name}"]`)
  if (!el) throw new Error(`Class scene: no [data-cs="${name}"] in the stage`)
  return el
}

function all(root: HTMLElement, name: string): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(`[data-cs="${name}"]`))
}

/** Finds every element the timeline and applyState touch, once, after the stage has rendered. */
export function collectStageEls(root: HTMLElement): StageEls {
  const captions = Object.fromEntries(
    CAPTIONS.map(({ id }) => [id, one(root, `caption-${id}`)]),
  ) as Record<CaptionId, HTMLElement>
  return {
    root,
    stage: one(root, 'stage'),
    copy: root.querySelector<HTMLElement>('[data-cs="copy"]'),
    projector: one(root, 'projector'),
    projectorSheet: one(root, 'projector-sheet'),
    projectorPull: one(root, 'projector-pull'),
    codeGlyphs: all(root, 'code-glyph'),
    codeBar: one(root, 'code-bar'),
    countRoll: one(root, 'count-roll'),
    phone: one(root, 'phone'),
    phoneTilt: one(root, 'phone-tilt'),
    glass: one(root, 'glass'),
    sheen: one(root, 'sheen'),
    statusTime: one(root, 'status-time'),
    checkInApp: one(root, 'check-in-app'),
    checkInForm: one(root, 'check-in-form'),
    typedKeys: all(root, 'typed-key'),
    checkInButton: one(root, 'check-in-button'),
    checkedIn: one(root, 'checked-in'),
    tick: one<SVGPathElement>(root, 'tick'),
    tap: one(root, 'tap'),
    captions,
    clock: one(root, 'clock'),
    seats: one(root, 'seats'),
    seatsOn: all(root, 'seat-on'),
    cue: one(root, 'cue'),
    rail: one(root, 'rail'),
    railFill: one(root, 'rail-fill'),
    railItems: all(root, 'rail-item'),
    laptop: one(root, 'laptop'),
    laptopScreen: one(root, 'laptop-screen'),
    laptopDark: one(root, 'laptop-dark'),
    cursor: one<SVGSVGElement>(root, 'cursor'),
    startButton: one(root, 'start-button'),
    laptopTimer: one(root, 'laptop-timer'),
    workingCount: one(root, 'working-count'),
    handedInCount: one(root, 'handed-in-count'),
    liveRows: all(root, 'live-row'),
    wire: one<SVGSVGElement>(root, 'wire'),
    wireBase: one<SVGPathElement>(root, 'wire-base'),
    wirePulse: one<SVGPathElement>(root, 'wire-pulse'),
    wireTag: one(root, 'wire-tag'),
    otherApp: one(root, 'other-app'),
    testApp: one(root, 'test-app'),
    testTimer: one(root, 'test-timer'),
    testProgress: one(root, 'test-progress'),
    questionBody: one(root, 'question-body'),
    questionNumber: one(root, 'question-number'),
    questionText: one(root, 'question-text'),
    options: all(root, 'option'),
    sync: one(root, 'sync'),
    syncText: one(root, 'sync-text'),
    nextButton: one(root, 'next-button'),
    net: one(root, 'net'),
    markCard: one(root, 'mark-card'),
    markProgress: one(root, 'mark-progress'),
    markBar: one(root, 'mark-bar'),
    markConfirm: one(root, 'mark-confirm'),
    releaseButton: one(root, 'release-button'),
    releaseNote: one(root, 'release-note'),
    answerView: one(root, 'answer-view'),
    answerGate: one(root, 'answer-gate'),
    answerCard: one(root, 'answer-card'),
    answerCardIn: one(root, 'answer-card-in'),
    answerMore: one(root, 'answer-more'),
    answerWho: one(root, 'answer-who'),
    guideItems: all(root, 'guide-item'),
    suggestion: one(root, 'suggestion'),
    suggestionChip: one(root, 'suggestion-chip'),
    comment: one(root, 'comment'),
    commentBox: one(root, 'comment-box'),
    commentTyped: one(root, 'comment-typed'),
    cardActions: one(root, 'card-actions'),
    cardConfirm: one(root, 'card-confirm'),
    cardCursor: one<SVGSVGElement>(root, 'card-cursor'),
  }
}
