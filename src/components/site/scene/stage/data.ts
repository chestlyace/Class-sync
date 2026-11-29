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

/** Marking (09:00): her short answer is student 12's, with a suggested 2 of 3. */
export const STUDENT_NUMBER = 12
export const SUGGESTED_MARK = 2
export const QUESTION_MARKS = 3
/** The marks the lecturer can pick instead. */
export const MARK_CHOICES = [0, 1, 2, 3] as const
/** Answers confirmed before and after hers, out of everyone who sat the test (HERE). */
export const CONFIRMED_BEFORE = 9
export const CONFIRMED_AFTER = 10
/** When she handed in (the test's end). */
export const HANDED_IN_AT = '08:40'
/** Her released result on the phone. */
export const RESULT = { total: '16 / 20', choice: '12 / 14', short: '4 / 6' } as const
/** The class's results on the laptop: one bar per band of marks out of 20, the class average's band (14-15) high. */
export const RESULT_BARS = [
  { band: '0-7', height: '12%', high: false },
  { band: '8-9', height: '22%', high: false },
  { band: '10-11', height: '40%', high: false },
  { band: '12-13', height: '64%', high: false },
  { band: '14-15', height: '100%', high: true },
  { band: '16-17', height: '72%', high: false },
  { band: '18-20', height: '34%', high: false },
] as const

/** Her name and matricule, at the top of her CA card. */
export const HER_LABEL = 'Ngo Bassa Mireille · HND2-SWE-014'
/** The student who is slipping, on his card. */
export const SLIPPING_LABEL = 'Mbarga Joel · HND2-SWE-031'
/** The CA (09:10) is out of 30. */
export const CA_MAX = 30
/** Her CA parts out of their maximums: Tests and Participation change during the chapter. */
export const CA_PARTS = {
  attendance: { value: 5, max: 5, bar: '100%' },
  assignments: { value: 7.5, max: 10, bar: '75%' },
  /** Her test mark lands: 0, then 8 of 10. */
  tests: { before: 0, after: 8, max: 10 },
  /** One tap of +1: 3, then 4 of 5. */
  participation: { before: 3, after: 4, max: 5 },
} as const
/** Her CA total before her test mark lands, once it has, and after the +1. */
export const CA_TOTAL = { before: 15.5, landed: 23.5, plus: 24.5 } as const
/**
 * The whole class's CA on the laptop: attendance, assignments, tests, participation and the total.
 * `wideOnly` rows are left out on a phone; `slip` is the student who is slipping.
 */
export const CA_CLASS = [
  { name: 'Ayuk Sandra', parts: [5, 9, 7, 4], ca: 25, me: false, wideOnly: false, slip: false },
  { name: 'Tchoua Brice', parts: [5, 7, 10, 3], ca: 25, me: false, wideOnly: false, slip: false },
  { name: 'Ngo Bassa Mireille', parts: [5, 7.5, 8, 4], ca: 24.5, me: true, wideOnly: false, slip: false },
  { name: 'Fon Emmanuella', parts: [4, 6.5, 9, 2], ca: 21.5, me: false, wideOnly: true, slip: false },
  { name: 'Mbarga Joel', parts: [2, 3, 0, 1], ca: 6, me: false, wideOnly: false, slip: true },
] as const
/** His CA, on his card: his row of the class table. */
const slipping = CA_CLASS.find((row) => row.slip)
if (!slipping) throw new Error('Class scene: CA_CLASS has no slipping student')
export const SLIPPING_TOTAL = slipping.ca
/** The participation buttons beside her name (the lecturer taps +1). */
export const PARTICIPATION_TAPS = ['−1', '+1'] as const

/** Revision (after class): the test's questions that fly to her phone as practice. */
export const FLYING_QUESTIONS = [3, 4, 5] as const
/** The practice question on her phone (question 4 of the test); she first picks option 0, wrong. */
export const PRACTICE_QUESTION = 4
/** Her score at the end of the practice round, out of the test's questions. */
export const PRACTICE_SCORE = 8
/** The files under the topic on her notes card: badge colour by kind. */
export const NOTE_FILES = [
  { key: 'pdf', kind: 'pdf' },
  { key: 'ppt', kind: 'ppt' },
  { key: 'link', kind: 'lnk' },
] as const
