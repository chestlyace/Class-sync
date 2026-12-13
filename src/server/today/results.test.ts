import { describe, expect, it } from 'vitest'
import type { StudentAssignmentSummary } from '@/server/assignments/student'
import type { MyTestItem } from '@/server/tests/attempt'
import { pickNewResults } from './results'

const at = new Date('2026-12-10T10:00:00Z')
const daysAgo = (n: number) => new Date(at.getTime() - n * 24 * 60 * 60_000)

function test(over: Partial<MyTestItem>): MyTestItem {
  return {
    testId: 't',
    code: 'C',
    title: 'Test',
    state: 'released',
    myStatus: 'handed_in',
    result: { score: 14, outOf: 20, mcqCorrect: 7, mcqCount: 10 },
    resultAt: daysAgo(1),
    review: 'open',
    isCatchUp: false,
    practice: false,
    ...over,
  }
}

function assignment(over: Partial<StudentAssignmentSummary>): StudentAssignmentSummary {
  return {
    id: 'a',
    courseId: 'c1',
    courseTitle: 'Databases',
    title: 'Essay',
    dueAt: daysAgo(5),
    state: 'graded',
    mark: 8,
    maxMark: 10,
    releasedAt: daysAgo(2),
    ...over,
  }
}

describe('pickNewResults', () => {
  it('keeps results from the last 14 days, newest first', () => {
    const results = pickNewResults(
      [{ courseId: 'c1', courseTitle: 'Databases', items: [test({ testId: 't1', resultAt: daysAgo(3) }), test({ testId: 'old', resultAt: daysAgo(20) })] }],
      [assignment({ id: 'a1', releasedAt: daysAgo(1) })],
      at,
    )
    expect(results.map((r) => [r.kind, r.id, r.score, r.outOf])).toEqual([
      ['assignment', 'a1', 8, 10],
      ['test', 't1', 14, 20],
    ])
  })

  it('leaves out hidden results, practice tests and unreleased marks', () => {
    const results = pickNewResults(
      [
        {
          courseId: 'c1',
          courseTitle: 'Databases',
          items: [test({ testId: 'hidden', result: null, resultAt: null }), test({ testId: 'practice', practice: true })],
        },
      ],
      [assignment({ id: 'pending', mark: null, releasedAt: null, state: 'submitted' })],
      at,
    )
    expect(results).toEqual([])
  })

  it('shows at most five', () => {
    const items = Array.from({ length: 7 }, (_, i) => test({ testId: `t${i}`, resultAt: daysAgo(i) }))
    expect(pickNewResults([{ courseId: 'c1', courseTitle: 'Databases', items }], [], at)).toHaveLength(5)
  })
})
