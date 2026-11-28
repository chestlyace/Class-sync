import { CA_PARTS, CA_TOTAL } from '../stage/data'
import { setStyle, setText, toggle } from './helpers'
import { inRanges, type Range, type Step } from './steps'
import type { ChapterState } from './types'

/** Her test mark lands on her Tests line, and the total has counted up by 31.6. */
const LANDED = 31.1
const SETTLED = 31.6
/** The lecturer taps +1 for participation. */
const PLUS = 33.22
/** The lecturer exports the class's CA to Excel. */
const EXPORTED = 36.08

/**
 * The CA chapter's pieces, each shown only in its own moment. The prototype opened the CA card's,
 * the chip's, the slip's and the Excel file's gates a few hundredths before the tweens that place
 * them (29.68, 30.38, 34.33, 36.08); here each opens when its piece is placed.
 */
const CARD: Range = [29.7, 34.32]
const CHIP: Range = [30.4, 31.13]
const SLIP: Range = [34.35, 35.88]
const EXCEL: Range = [36.1, 37.85]
/** The card's cursor, for the +1 tap. */
const CARD_CURSOR: Range = [32.88, 33.66]

/** Her CA lines: attendance, assignments, tests, participation. */
const TESTS = 2
const PARTICIPATION = 3

/** Her phone shows her CA. */
export const CA_PHONE_VIEWS: readonly Step<string>[] = [[36, 'ca']]
/** The laptop shows the whole class's CA. */
export const CA_LAPTOP_SCREENS: readonly Step<string>[] = [[33.9, 'ca']]
/** The lecturer's cursor goes to Export to Excel. */
export const CA_CURSOR: readonly Range[] = [[35.63, 36.65]]

/** A bar's width for a part of a whole (her CA lines): "80%" for 8 of 10. */
export function barWidth(value: number, max: number): string {
  return `${(value * 100) / max}%`
}

/**
 * Her CA total at t (prototype `total`), to the half mark: before her test mark lands, counting up
 * as it does (31.1 to 31.6), then with it, then with the +1.
 */
export function caTotalAt(t: number): number {
  const raw =
    t < LANDED
      ? CA_TOTAL.before
      : t < SETTLED
        ? CA_TOTAL.before + ((CA_TOTAL.landed - CA_TOTAL.before) * (t - LANDED)) / (SETTLED - LANDED)
        : t >= PLUS
          ? CA_TOTAL.plus
          : CA_TOTAL.landed
  return Math.round(raw * 2) / 2
}

/**
 * Whether her CA line i is lit at t: the Tests line as her mark lands, each line in turn as the
 * total settles (32.1 on, 0.22 apart), and Participation at the tap (prototype `caRows`).
 */
export function caRowLit(t: number, i: number): boolean {
  return (
    (i === TESTS && t >= LANDED && t < 31.75) ||
    (t >= 32.1 + i * 0.22 && t < 32.45 + i * 0.22) ||
    (i === PARTICIPATION && t >= PLUS && t < 33.7)
  )
}

/** The CA card, the flying mark, the slipping student and the Excel file at time t (prototype `state(t)`, CA lines). */
export const caState: ChapterState = (t, els, text) => {
  const { ca } = els
  const landed = t >= LANDED
  const plus = t >= PLUS
  const { tests, participation } = CA_PARTS

  // Her CA card.
  setText(ca.total, text.ca.totals[Math.round((caTotalAt(t) - CA_TOTAL.before) * 2)])
  setStyle(ca.testsBar, 'width', barWidth(landed ? tests.after : tests.before, tests.max))
  setText(ca.testsValue, text.ca.tests[landed ? 1 : 0])
  setText(ca.testsNote, landed ? text.ca.counted : text.ca.pending)
  const part = plus ? participation.after : participation.before
  setStyle(ca.participationBar, 'width', barWidth(part, participation.max))
  setText(ca.participationValue, text.ca.participation[plus ? 1 : 0])
  toggle(ca.plus, 'hit', plus)
  ca.rows.forEach((row, i) => toggle(row, 'lit', caRowLit(t, i)))

  // What is on the stage when.
  toggle(ca.gate, 'live', inRanges(t, [CARD]))
  toggle(ca.chipGate, 'live', inRanges(t, [CHIP]))
  toggle(ca.slipGate, 'live', inRanges(t, [SLIP]))
  toggle(ca.excelGate, 'live', inRanges(t, [EXCEL]))
  toggle(ca.cursor, 'live', inRanges(t, [CARD_CURSOR]))

  // The class's CA on the laptop, exported.
  const exported = t >= EXPORTED
  toggle(ca.exportButton, 'done', exported)
  setText(ca.exportButton, exported ? text.ca.exported : text.ca.export)
}
