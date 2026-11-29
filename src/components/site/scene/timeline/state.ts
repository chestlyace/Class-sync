import { ASSISTANT_CURSOR, ASSISTANT_LAPTOP_SCREENS, assistantState } from './assistant-state'
import { CA_CURSOR, CA_LAPTOP_SCREENS, CA_PHONE_VIEWS, caState } from './ca-state'
import { clockAt } from './clock'
import { inWindows, setAttr, setText, toggle } from './helpers'
import {
  MARKING_CURSOR,
  MARKING_LAPTOP_SCREENS,
  MARKING_NOTICES,
  MARKING_PHONE_VIEWS,
  markingNoticeText,
  markingState,
} from './marking-state'
import { REVISION_CURSOR, REVISION_LAPTOP_SCREENS, REVISION_PHONE_VIEWS, revisionState } from './revision-state'
import { inRanges, stepAt } from './steps'
import { markTimes } from './taps'
import {
  TEST_CURSOR,
  TEST_LAPTOP_SCREENS,
  TEST_NOTICES,
  TEST_PHONE_VIEWS,
  testNoticeText,
  testState,
} from './test-state'
import type { ApplyState } from './types'

/**
 * The time the stage shows when nothing plays: the still layout (server render, JavaScript off,
 * reduced motion) and what the engine restores when pinned mode ends. The markup's initial text
 * and classes must equal what `applyState(STILL_TIME, ...)` writes.
 */
export const STILL_TIME = 0

/** Where each time-rail item stops being the current one (the last stays current to the end). */
export const RAIL_ENDS: readonly number[] = [10.6, 20.6, 29.9, 37.9, 46.9]

// What several chapters share, in time order: each chapter adds its steps and windows.
/** The screen on her phone after check-in (the test runner's data-view). */
const PHONE_VIEWS = [...TEST_PHONE_VIEWS, ...MARKING_PHONE_VIEWS, ...CA_PHONE_VIEWS, ...REVISION_PHONE_VIEWS]
/** The screen on the lecturer's laptop (data-screen). */
const LAPTOP_SCREENS = [
  ...TEST_LAPTOP_SCREENS,
  ...MARKING_LAPTOP_SCREENS,
  ...CA_LAPTOP_SCREENS,
  ...REVISION_LAPTOP_SCREENS,
  ...ASSISTANT_LAPTOP_SCREENS,
]
/** When the lecturer's cursor is on the laptop's screen. */
const CURSOR = [...TEST_CURSOR, ...MARKING_CURSOR, ...CA_CURSOR, ...REVISION_CURSOR, ...ASSISTANT_CURSOR]
/** The notices at the top of the test runner. */
const NOTICES = [...TEST_NOTICES, ...MARKING_NOTICES]

/**
 * Everything on the stage that depends on the moment, from timeline time alone (the prototype's
 * `state(t)`). Transient marks (the tap, the pulse, the cursor) are shown only inside their own
 * windows here, so nothing lingers after scrolling back, whatever state a tween was left in. Each
 * chapter's own part is its state function (test-state.ts, ...).
 */
export const applyState: ApplyState = (t, els, text) => {
  const clock = clockAt(t)
  setText(els.clock, clock)
  setText(els.statusTime, clock.slice(0, 5))

  // The times tapAt and pulseAt recorded while the chapters built the timeline (taps.ts).
  toggle(els.tap, 'live', inWindows(t, markTimes(els.tap), 0.03, 0.4))
  toggle(els.wirePulse, 'live', inWindows(t, markTimes(els.wirePulse), 0.02, 0.26))
  toggle(els.cursor, 'live', inRanges(t, CURSOR))

  setAttr(els.testApp, 'data-view', stepAt(t, PHONE_VIEWS))
  setAttr(els.laptopScreen, 'data-screen', stepAt(t, LAPTOP_SCREENS))

  // The notice keeps its last text while it slides away; before the first one it holds the
  // markup's text (the offline notice), so the still time writes the server state back.
  const notice = NOTICES.find(([range]) => inRanges(t, [range]))?.[1]
  setAttr(els.net, 'data-n', notice ?? '')
  const noticeText = notice
    ? (testNoticeText(notice, text) ?? markingNoticeText(notice, text))
    : t < NOTICES[0][0][0]
      ? text.test.net.offline
      : null
  if (noticeText !== null) setText(els.net, noticeText)

  els.railItems.forEach((li, i) => {
    const from = i === 0 ? -Infinity : RAIL_ENDS[i - 1]
    const to = i < RAIL_ENDS.length ? RAIL_ENDS[i] : Infinity
    toggle(li, 'now', t >= from && t < to)
  })

  testState(t, els, text)
  markingState(t, els, text)
  caState(t, els, text)
  revisionState(t, els, text)
  assistantState(t, els, text)
}
