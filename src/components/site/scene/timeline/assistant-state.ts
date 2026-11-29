import { setText, toggle } from './helpers'
import { inRanges, typedAt, type Range, type Step } from './steps'
import type { ChapterState } from './types'

/**
 * The chat is on the stage. The prototype opened its gate at 46.78, a moment before the chat is
 * placed (46.8).
 */
const CHAT: Range = [46.8, 52.95]
/** The lecturer's question is typed in. */
const PROMPT_TYPING: Range = [47.5, 48.5]
/** What the assistant does (read the CA, read attendance, save a draft), one after another. */
const TOOLS_FROM = 49.0
const TOOLS_STEP = 0.3
/** Its reply, typed in, then the draft it saved. */
const REPLYING = 49.95
const REPLY_TYPING: Range = [50.0, 51.1]
const DRAFTED = 51.5
/** The lecturer starts the catch-up test on the laptop. */
const STARTED = 53.42

/** The laptop: the course's tests, with the assistant's draft. */
export const ASSISTANT_LAPTOP_SCREENS: readonly Step<string>[] = [[52.3, 'draft']]
/** The lecturer's cursor goes to Start catch-up. */
export const ASSISTANT_CURSOR: readonly Range[] = [[52.98, 54.05]]

/** The chat and the draft on the laptop at time t (prototype `state(t)`, assistant lines). */
export const assistantState: ChapterState = (t, els, text) => {
  const { assistant } = els
  const a = text.assistant
  toggle(assistant.chatGate, 'live', inRanges(t, [CHAT]))
  setText(assistant.prompt, typedAt(a.prompt, t, PROMPT_TYPING[0], PROMPT_TYPING[1]))
  assistant.tools.forEach((tool, i) => toggle(tool, 'on', t >= TOOLS_FROM + i * TOOLS_STEP))
  toggle(assistant.reply, 'on', t >= REPLYING)
  setText(assistant.replyText, typedAt(a.reply, t, REPLY_TYPING[0], REPLY_TYPING[1]))
  toggle(assistant.draft, 'on', t >= DRAFTED)

  // Only the lecturer starts it.
  const started = t >= STARTED
  toggle(assistant.catchUpButton, 'done', started)
  setText(assistant.catchUpButton, started ? a.started : a.start)
  setText(assistant.catchUpNote, started ? a.startedNote : a.draftNote)
}
