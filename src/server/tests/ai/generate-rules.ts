import { isValidMark, MARK_STEP } from '@/server/assignments/rules'
import {
  GUIDE_MAX,
  MAX_QUESTIONS,
  MCQ_OPTIONS_MAX,
  MCQ_OPTIONS_MIN,
  OPTION_MAX,
  PROMPT_MAX,
  QUESTION_MARK_MAX,
  type QuestionInput,
} from '../rules'

/** Which kinds of question the lecturer asked for. */
export type GenerateMix = 'mcq' | 'short' | 'both'

/** The most questions one request may ask for (the editor holds MAX_QUESTIONS in all). */
export const GENERATE_COUNT_MAX = 30
export const GENERATE_COUNT_DEFAULT = 10
export const GENERATE_INSTRUCTIONS_MAX = 1000
/** At most this many notes may be picked at once. */
export const GENERATE_NOTES_MAX = 20
/** At most this many files may be uploaded at once. */
export const GENERATE_UPLOADS_MAX = 5
/** A PDF or Word file over this size is not sent (the model's request size is limited). */
export const GENERATE_DOCUMENT_MAX_BYTES = 4.5 * 1024 * 1024
/** An uploaded image may be this large before it is scaled down. */
export const GENERATE_IMAGE_MAX_BYTES = 15 * 1024 * 1024

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Trimmed, with runs of blank lines collapsed; '' when not a string. */
function textOf(value: unknown): string {
  return typeof value === 'string' ? value.trim().replace(/\n{3,}/g, '\n\n') : ''
}

/** A mark the editor accepts (0.25 to 100 in 0.25 steps, rounded to the nearest step), or null for the test's default. */
function markOf(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  const rounded = Math.round(value / MARK_STEP) * MARK_STEP
  return rounded >= MARK_STEP && isValidMark(rounded, QUESTION_MARK_MAX) ? rounded : null
}

function mcqOf(prompt: string, mark: number | null, raw: Record<string, unknown>): QuestionInput | null {
  if (!Array.isArray(raw.options)) return null
  const options: { text: string; correct: boolean }[] = []
  const seen = new Set<string>()
  for (const o of raw.options) {
    if (!isRecord(o)) continue
    const text = textOf(o.text)
    if (!text || text.length > OPTION_MAX) continue
    const key = text.toLocaleLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    options.push({ text, correct: o.correct === true })
  }
  if (options.length < MCQ_OPTIONS_MIN || options.length > MCQ_OPTIONS_MAX) return null
  // Exactly one right answer, as the editor requires; anything else can't be trusted to fix.
  if (options.filter((o) => o.correct).length !== 1) return null
  return { kind: 'mcq', prompt, mark, options }
}

function shortOf(prompt: string, mark: number | null, raw: Record<string, unknown>): QuestionInput | null {
  const guide = textOf(raw.guide)
  if (!guide || guide.length > GUIDE_MAX) return null
  return { kind: 'short', prompt, mark, guide }
}

/**
 * The model's questions as the editor can hold them. A question that breaks a rule the editor
 * enforces (prompt or option length, 2 to 6 distinct options with exactly one correct, a marking
 * guide for a short answer) is dropped rather than repaired, as is one of a kind the lecturer did
 * not ask for. At most `count` questions come back (and never more than MAX_QUESTIONS).
 */
export function cleanGeneratedQuestions(output: unknown, opts: { count: number; mix: GenerateMix }): QuestionInput[] {
  const raw = isRecord(output) && Array.isArray(output.questions) ? output.questions : []
  const limit = Math.min(opts.count, MAX_QUESTIONS)
  const out: QuestionInput[] = []
  const seenPrompts = new Set<string>()
  for (const q of raw) {
    if (out.length >= limit) break
    if (!isRecord(q)) continue
    if (opts.mix !== 'both' && q.kind !== opts.mix) continue
    const prompt = textOf(q.prompt)
    if (!prompt || prompt.length > PROMPT_MAX) continue
    const key = prompt.toLocaleLowerCase()
    if (seenPrompts.has(key)) continue
    const mark = markOf(q.mark)
    const question = q.kind === 'mcq' ? mcqOf(prompt, mark, q) : q.kind === 'short' ? shortOf(prompt, mark, q) : null
    if (!question) continue
    seenPrompts.add(key)
    out.push(question)
  }
  return out
}

/** A suggested title, trimmed and cut to fit; '' when there is none. */
export function cleanGeneratedTitle(output: unknown, max: number): string {
  if (!isRecord(output)) return ''
  return textOf(output.title).replace(/\s+/g, ' ').slice(0, max).trim()
}
