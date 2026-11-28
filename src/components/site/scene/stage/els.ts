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
  }
}
