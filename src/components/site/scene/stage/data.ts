/**
 * Example data on the stage (as in the prototype): not copy, so not in the message files.
 * Names of people and their initials, codes, counts and clock times.
 */

/** Check-in codes; the projector shows the first and rotates through the rest at the top. */
export const CODES = ['K7XM4P', 'R2DQ8H', 'M9TC3W', 'B4VN6X', 'H8LP2F'] as const

/** The room: 41 students; the three at these seats have not checked in yet. */
export const INITIALS = [
  'NB', 'TB', 'FE', 'MJ', 'AS', 'EK', 'NT', 'BF', 'AM', 'KD', 'TN', 'OE', 'SM', 'FA', 'NN', 'TC', 'MB', 'EA', 'KF',
  'AT', 'NS', 'DJ', 'BM', 'FN', 'EO', 'TA', 'MK', 'NA', 'SE', 'FT', 'AB', 'KN', 'TM', 'NE', 'BS', 'ZA', 'MA', 'EF',
  'ND', 'TK', 'AN',
] as const
export const AWAY_SEATS: ReadonlySet<number> = new Set([7, 19, 33])

export const CLASS_SIZE = INITIALS.length
export const HERE = CLASS_SIZE - AWAY_SEATS.size

/** The projector's count rolls from one to the other when she checks in. */
export const COUNT_BEFORE = HERE - 1

export const CLASS_START = '08:00'
export const CHECK_IN_CLOSES = '08:10'
export const NUDGE_AT = '08:03'

/** The lecturer's initials on the laptop's app bar. */
export const LECTURER_INITIALS = 'CA'

/** The test (08:20): ten questions; the scene shows her on questions 4 and 5. */
export const QUESTION_COUNT = 10
export const QUESTIONS = [
  // `pick` is the option she taps; `progress` is the bar at the top of the test on her phone.
  { n: 4, key: 'q4', pick: 1, progress: '40%' },
  { n: 5, key: 'q5', pick: 2, progress: '50%' },
] as const

/** The laptop's live view: her row first, then three classmates (the last two only when wide). */
export const LIVE_ROWS = [
  { name: 'Ngo Bassa Mireille', me: true, wideOnly: false },
  { name: 'Tchoua Brice', me: false, wideOnly: false },
  { name: 'Fon Emmanuella', me: false, wideOnly: true },
] as const
/** The one who has not joined the test (a fixed row). */
export const NOT_JOINED = 'Mbarga Joel'
