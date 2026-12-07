import { describe, expect, it } from 'vitest'
import { cleanGeneratedQuestions, cleanGeneratedTitle } from './generate-rules'

const mcq = (prompt: string, options: { text: string; correct: boolean }[], mark: unknown = null) => ({
  kind: 'mcq',
  prompt,
  mark,
  options,
  guide: '',
})
const short = (prompt: string, guide: string, mark: unknown = null) => ({ kind: 'short', prompt, mark, options: [], guide })
const opts = (n: number, correct = 0) => Array.from({ length: n }, (_, i) => ({ text: `Option ${i + 1}`, correct: i === correct }))

describe('cleanGeneratedQuestions', () => {
  it('keeps questions the editor accepts, trimmed, with marks rounded to 0.25', () => {
    const out = cleanGeneratedQuestions(
      { questions: [mcq('  What is a cell?  ', opts(4), 2.1), short('Explain osmosis.', ' Water moves across a membrane. ', 4)] },
      { count: 10, mix: 'both' },
    )
    expect(out).toEqual([
      { kind: 'mcq', prompt: 'What is a cell?', mark: 2, options: opts(4) },
      { kind: 'short', prompt: 'Explain osmosis.', mark: 4, guide: 'Water moves across a membrane.' },
    ])
  })

  it('drops an MCQ without exactly one correct option, or with too few or too many options', () => {
    const out = cleanGeneratedQuestions(
      {
        questions: [
          mcq('No right answer', opts(3, -1)),
          mcq('Two right answers', [...opts(2), { text: 'Option 3', correct: true }]),
          mcq('One option', opts(1)),
          mcq('Seven options', opts(7)),
          mcq('Duplicate options collapse', [{ text: 'A', correct: true }, { text: 'a', correct: false }]),
          mcq('Good', opts(2)),
        ],
      },
      { count: 10, mix: 'both' },
    )
    expect(out.map((q) => q.prompt)).toEqual(['Good'])
  })

  it('drops short answers without a guide, unknown kinds, repeats and the kinds not asked for', () => {
    const raw = {
      questions: [short('No guide', '  '), { kind: 'essay', prompt: 'x' }, short('Same', 'g'), short('same', 'g'), mcq('An MCQ', opts(3))],
    }
    expect(cleanGeneratedQuestions(raw, { count: 10, mix: 'both' }).map((q) => q.prompt)).toEqual(['Same', 'An MCQ'])
    expect(cleanGeneratedQuestions(raw, { count: 10, mix: 'short' }).map((q) => q.prompt)).toEqual(['Same'])
    expect(cleanGeneratedQuestions(raw, { count: 10, mix: 'mcq' }).map((q) => q.prompt)).toEqual(['An MCQ'])
  })

  it('leaves out-of-range marks to the default and stops at the count asked for', () => {
    const raw = { questions: [short('A', 'g', 0), short('B', 'g', 500), short('C', 'g', 'two'), short('D', 'g')] }
    const out = cleanGeneratedQuestions(raw, { count: 3, mix: 'both' })
    expect(out.map((q) => [q.prompt, q.mark])).toEqual([
      ['A', null],
      ['B', null],
      ['C', null],
    ])
  })

  it('returns nothing for output of the wrong shape', () => {
    expect(cleanGeneratedQuestions(null, { count: 5, mix: 'both' })).toEqual([])
    expect(cleanGeneratedQuestions({ questions: 'no' }, { count: 5, mix: 'both' })).toEqual([])
  })
})

describe('cleanGeneratedTitle', () => {
  it('trims, flattens and cuts the title', () => {
    expect(cleanGeneratedTitle({ title: '  CA 1:\n cells  ' }, 200)).toBe('CA 1: cells')
    expect(cleanGeneratedTitle({ title: 'x'.repeat(300) }, 200)).toHaveLength(200)
    expect(cleanGeneratedTitle({}, 200)).toBe('')
  })
})
