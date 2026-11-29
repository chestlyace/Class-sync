import { setText, toggle } from './helpers'
import { inRanges, typedAt, type Range, type Step } from './steps'
import type { ChapterState } from './types'

/** The lecturer turns the test into practice. */
const TURNED = 38.32
/** She picks a wrong answer, sees the right one, then the explanation. */
const ANSWERED = 40.94
const FEEDBACK = 41.05
/**
 * The flying questions and her notes card are on the stage. The prototype opened their gates at
 * 38.38 and 42.28, a moment before the first question and the card are placed (38.4, 42.3).
 */
const QUESTIONS: Range = [38.4, 39.4]
const NOTES: Range = [42.3, 45.02]
/** She types into the search on her notes, and the words are found in them. */
const SEARCH_TYPING: Range = [43.1, 43.8]
const FOUND = 43.85

/** Her phone: practice, a question, then the end of the round. */
export const REVISION_PHONE_VIEWS: readonly Step<string>[] = [
  [39.1, 'prac'],
  [40.3, 'pq'],
  [45.2, 'pend'],
]
/** The laptop: the ended test, turned into practice. */
export const REVISION_LAPTOP_SCREENS: readonly Step<string>[] = [[37.7, 'prac']]
/** The lecturer's cursor goes to Turn into practice. */
export const REVISION_CURSOR: readonly Range[] = [[37.88, 38.85]]

/** Practice on her phone, the questions on their way, and her notes at time t (prototype `state(t)`, revision lines). */
export const revisionState: ChapterState = (t, els, text) => {
  const { revision } = els
  const turned = t >= TURNED
  toggle(revision.practiceButton, 'done', turned)
  setText(revision.practiceButton, turned ? text.revision.turned : text.revision.turn)
  toggle(revision.questionsGate, 'live', inRanges(t, [QUESTIONS]))

  // Her practice answer: the first option is wrong, the second right.
  const answered = t >= ANSWERED
  toggle(revision.options[0], 'bad', answered)
  toggle(revision.options[1], 'good', answered)
  toggle(revision.feedback, 'show', t >= FEEDBACK)

  // Her notes, searched.
  toggle(revision.notesGate, 'live', inRanges(t, [NOTES]))
  setText(revision.searchTyped, typedAt(text.revision.search, t, SEARCH_TYPING[0], SEARCH_TYPING[1]))
  toggle(revision.searchHit, 'hit', t >= FOUND)
}
