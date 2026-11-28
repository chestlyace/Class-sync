import { HERE, QUESTIONS } from '../stage/data'
import { testElapsedAt, timeLeftAt } from './clock'
import { setAttr, setStyle, setText, toggle } from './helpers'
import { inRanges, type Range, type Step } from './steps'
import type { ChapterState, SceneText } from './types'

/** The lecturer presses Start (the test runs from here), and the 20 minutes are up. */
const STARTED = 12.0
const ENDED = 17.7
/** The question on her phone changes from 4 to 5. */
const SECOND_QUESTION = 14.25

/** No network, then back online (prototype `offline`, `back`). */
const OFFLINE: Range = [13.9, 14.95]
const BACK: Range = [14.95, 15.45]
/** She is in the other app (her row says Away), then warned about the exit. */
const AWAY: Range = [15.85, 16.65]
const EXIT_WARNING: Range = [16.7, 17.35]
/** The other app's dark bar is behind the status bar. */
const OTHER_APP: Range = [15.8, 16.72]
/** Her row on the laptop flashes when something of hers reaches it. */
const ROW_FLASHES: readonly Range[] = [
  [13.4, 13.9],
  [15.42, 15.8],
  [16.02, 16.4],
  [17.9, 18.3],
]

/** The phone's screens during the test (state.ts merges every chapter's steps). */
export const TEST_PHONE_VIEWS: readonly Step<string>[] = [
  [0, 'wait'],
  [12.15, 'q'],
  [ENDED, 'done'],
]
/** The laptop shows the live view until marking. */
export const TEST_LAPTOP_SCREENS: readonly Step<string>[] = [[0, 'live']]
/** When the lecturer's cursor is on the laptop's screen. */
export const TEST_CURSOR: readonly Range[] = [[11.38, 12.6]]

/** The notice at the top of the test, by kind (state.ts writes it with the other chapters'). */
export type NoticeKind = 'off' | 'on' | 'exit' | 'note'
export const TEST_NOTICES: ReadonlyArray<readonly [Range, NoticeKind]> = [
  [OFFLINE, 'off'],
  [BACK, 'on'],
  [EXIT_WARNING, 'exit'],
]
export function testNoticeText(kind: NoticeKind, text: SceneText): string | null {
  if (kind === 'off') return text.test.net.offline
  if (kind === 'on') return text.test.net.back
  if (kind === 'exit') return text.test.net.exit
  return null
}

/** Questions answered by her at t (prototype `mine`): she is on question 4 when the scene starts. */
export function myAnswersAt(t: number): number {
  if (t < STARTED) return 0
  if (t < 12.5) return Math.floor(((t - 12) * 3.99) / 0.5)
  if (t < 13.15) return 3
  if (t < 14.95) return 4
  if (t < 17.0) return 5
  if (t >= ENDED) return 10
  return Math.min(9, 5 + Math.floor(((t - 17) * 5) / 0.7))
}

/** A classmate's answers at t: steady with the clock, `final` once the test has ended. */
export function classmateAnswersAt(t: number, pace: number, final: number): number {
  if (t >= ENDED) return final
  return Math.min(final, Math.floor((Math.round(testElapsedAt(t)) / 1200) * pace))
}

type RowStatus = 'waiting' | 'working' | 'away' | 'handed'
const STATUS_LABEL = { waiting: 'waiting', working: 'working', away: 'away', handed: 'handedIn' } as const

/** The test on her phone and on the laptop at time t (prototype `state(t)`, test lines). */
export const testState: ChapterState = (t, els, text) => {
  const started = t >= STARTED
  const ended = t >= ENDED
  const left = timeLeftAt(t)
  setText(els.testTimer, left)
  setText(els.laptopTimer, left)
  setAttr(els.laptop, 'data-phase', ended ? 'ended' : started ? 'running' : 'lobby')

  // Question 4, then 5; the option she picks, and "Saved".
  const qi = t >= SECOND_QUESTION ? 1 : 0
  const question = text.test.questions[qi]
  const picked = qi === 0 ? t >= 13.15 : t >= 14.55
  setStyle(els.testProgress, 'width', ended ? '100%' : QUESTIONS[qi].progress)
  setText(els.questionNumber, question.number)
  setText(els.questionText, question.text)
  els.options.forEach((option, i) => {
    setText(option, question.options[i])
    toggle(option, 'sel', picked && i === QUESTIONS[qi].pick)
  })
  const offline = inRanges(t, [OFFLINE])
  const away = inRanges(t, [AWAY])
  toggle(els.sync, 'show', picked || offline)
  toggle(els.sync, 'off', offline)
  setText(els.syncText, offline ? text.test.savedOffline : text.test.saved)
  setText(els.nextButton, t >= 17.3 ? text.test.handIn : text.test.next)
  toggle(els.glass, 'sys', inRanges(t, [OTHER_APP]))
  toggle(els.wire, 'off', offline)
  toggle(els.wireTag, 'on', offline)

  // The laptop's live view: her row, two classmates, and the counts.
  const status: RowStatus = !started ? 'waiting' : ended ? 'handed' : 'working'
  const writeRow = (row: HTMLElement, s: RowStatus, answered: number, exits: number) => {
    const [, cell, answers, exitCell] = Array.from(row.children)
    setAttr(cell, 'data-s', s)
    setText(cell, text.test.status[STATUS_LABEL[s]])
    setText(answers, text.test.answers[answered])
    setText(exitCell, String(exits))
  }
  const [mine, second, third] = els.liveRows
  writeRow(mine, away ? 'away' : status, myAnswersAt(t), t >= 15.85 ? 1 : 0)
  writeRow(second, status, classmateAnswersAt(t, 10.6, 10), 0)
  writeRow(third, status, classmateAnswersAt(t, 9.5, 9), 0)
  setText(els.workingCount, String(!started || ended ? 0 : away ? HERE - 1 : HERE))
  setText(els.handedInCount, String(ended ? HERE : 0))
  toggle(mine, 'flash', inRanges(t, ROW_FLASHES))
}
