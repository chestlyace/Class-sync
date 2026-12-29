import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/server/auth/session', () => ({ getCtx: async () => ({ user: { id: 'u2' } }) }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
const recordPracticeOutcomes = vi.hoisted(() => vi.fn(async () => ({ saved: 1 })))
const recordTestPracticeOutcomes = vi.hoisted(() => vi.fn(async () => ({ saved: 1 })))
vi.mock('@/server/revision/practice', () => ({ recordPracticeOutcomes }))
vi.mock('@/server/tests/review', () => ({ recordTestPracticeOutcomes }))

import { recordTestPracticeOutcomesAction } from '../../(test)/t/[code]/review-actions'
import { recordPracticeOutcomesAction } from './practice-actions'

const outcomes = [{ questionId: 'q1', correct: true }]

describe.each([
  { name: 'topic practice', action: recordPracticeOutcomesAction, service: recordPracticeOutcomes },
  { name: 'test practice', action: recordTestPracticeOutcomesAction, service: recordTestPracticeOutcomes },
])('$name answers', ({ action, service }) => {
  beforeEach(() => void service.mockClear())

  it('are recorded for the student who gave them', async () => {
    expect(await action('u2', 'x1', outcomes)).toMatchObject({ ok: true })
    expect(service).toHaveBeenCalledOnce()
  })

  it('are refused, and so stay queued, when someone else is signed in now', async () => {
    expect(await action('u1', 'x1', outcomes)).toMatchObject({ ok: false, code: 'UNAUTHENTICATED' })
    expect(service).not.toHaveBeenCalled()
  })
})
