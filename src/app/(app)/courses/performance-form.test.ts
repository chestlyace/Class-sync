import { describe, expect, it } from 'vitest'
import {
  parseBestOfInput,
  parseDecimalInput,
  parseWholeInput,
  POINT_FIELDS,
  sumInCents,
  syncSavedGroupIds,
  type GroupDraft,
} from './performance-form'

describe('parseDecimalInput', () => {
  it('reads English and French decimals', () => {
    expect(parseDecimalInput('7.25')).toBe(7.25)
    expect(parseDecimalInput(' 7,25 ')).toBe(7.25)
    expect(parseDecimalInput('30')).toBe(30)
  })

  it('refuses blank, negative and junk input', () => {
    for (const raw of ['', '  ', '-1', 'abc', '1e3', '1.', '.5', '1,2,3']) {
      expect(parseDecimalInput(raw)).toBeNaN()
    }
  })
})

describe('parseWholeInput', () => {
  it('reads whole numbers only', () => {
    expect(parseWholeInput('5')).toBe(5)
    expect(parseWholeInput('5.5')).toBeNaN()
    expect(parseWholeInput('')).toBeNaN()
  })
})

describe('parseBestOfInput', () => {
  it('reads blank as every test (null) and a whole number as itself', () => {
    expect(parseBestOfInput('')).toBeNull()
    expect(parseBestOfInput('  ')).toBeNull()
    expect(parseBestOfInput(' 3 ')).toBe(3)
  })

  it('reads anything else as NaN, for the form to flag', () => {
    for (const raw of ['two', '2.5', '-1']) expect(parseBestOfInput(raw)).toBeNaN()
  })
})

describe('POINT_FIELDS', () => {
  it('lists test points with the other parts', () => {
    expect(POINT_FIELDS).toEqual(['attendancePoints', 'assignmentPoints', 'participationPoints', 'testPoints'])
  })
})

describe('sumInCents', () => {
  it('adds without float drift', () => {
    expect(sumInCents([0.1, 0.2])).toBe(30)
    expect(sumInCents([10, 10, 5])).toBe(2500)
    expect(sumInCents([3.33, 3.33, 3.34])).toBe(1000)
  })

  it('counts unreadable values as 0', () => {
    expect(sumInCents([Number.NaN, 5])).toBe(500)
  })
})

describe('syncSavedGroupIds', () => {
  it('copies the ids returned by save into the drafts, keeping their keys and text', () => {
    const drafts: GroupDraft[] = [
      { key: 'g1', id: 'ca-1', name: 'CA 1', points: '10', bestOf: '' },
      { key: 'g2', id: null, name: 'CA 2', points: '10', bestOf: '' },
    ]
    expect(syncSavedGroupIds(drafts, [{ id: 'ca-1' }, { id: 'ca-2' }])).toEqual([
      { key: 'g1', id: 'ca-1', name: 'CA 1', points: '10', bestOf: '' },
      { key: 'g2', id: 'ca-2', name: 'CA 2', points: '10', bestOf: '' },
    ])
    // A rename after another tab assigned a test to CA 2 now sends ca-2, not null.
    expect(syncSavedGroupIds(drafts, [{ id: 'ca-1' }, { id: 'ca-2' }])?.[1].id).toBe('ca-2')
  })

  it('leaves drafts alone when the saved list changed length while saving', () => {
    const drafts: GroupDraft[] = [{ key: 'g1', id: null, name: 'CA 1', points: '10', bestOf: '' }]
    expect(syncSavedGroupIds(drafts, [{ id: 'ca-1' }, { id: 'ca-2' }])).toBe(drafts)
  })
})
