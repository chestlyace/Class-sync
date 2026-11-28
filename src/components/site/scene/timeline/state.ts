import { clockAt } from './clock'
import { inWindows, setText } from './helpers'
import type { ApplyState } from './types'

/**
 * The time the stage shows when nothing plays: the still layout (server render, JavaScript off,
 * reduced motion) and what the engine restores when pinned mode ends. The markup's initial text
 * and classes must equal what `applyState(STILL_TIME, ...)` writes.
 */
export const STILL_TIME = 0

/** When a finger taps the phone (tapAt calls). Later chapters add 13.04, 14.44, 17.56, 28.12, 40.9. */
export const TAP_TIMES: readonly number[] = [4.97]

/** Where each time-rail item stops being the current one (the last stays current to the end). */
export const RAIL_ENDS: readonly number[] = [10.6, 20.6, 29.9, 37.9, 46.9]

const toggle = (el: Element, name: string, on: boolean) => {
  if (el.classList.contains(name) !== on) el.classList.toggle(name, on)
}

/**
 * Everything on the stage that depends on the moment, from timeline time alone (the prototype's
 * `state(t)`). Transient marks (the tap) are shown only inside their own windows here, so nothing
 * lingers after scrolling back, whatever state a tween was left in.
 */
export const applyState: ApplyState = (t, els) => {
  const clock = clockAt(t)
  setText(els.clock, clock)
  setText(els.statusTime, clock.slice(0, 5))

  toggle(els.tap, 'live', inWindows(t, TAP_TIMES, 0.03, 0.4))

  els.railItems.forEach((li, i) => {
    const from = i === 0 ? -Infinity : RAIL_ENDS[i - 1]
    const to = i < RAIL_ENDS.length ? RAIL_ENDS[i] : Infinity
    toggle(li, 'now', t >= from && t < to)
  })
}
