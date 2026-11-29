import { describe, expect, it } from 'vitest'
import { FEATURES, FEATURE_SLUGS, HOME_WINDOW } from './features'
import { timeAt, trackUnits } from './window'

describe('timeAt', () => {
  it('starts and ends on the window edges', () => {
    expect(timeAt([11.3, 19.6], 0)).toBe(11.3)
    expect(timeAt([11.3, 19.6], 1)).toBeCloseTo(19.6, 10)
  })

  it('moves linearly in between', () => {
    expect(timeAt([0, 10], 0.5)).toBe(5)
    expect(timeAt([20.4, 29.2], 0.25)).toBeCloseTo(22.6, 10)
  })

  it('clamps progress outside 0 to 1', () => {
    expect(timeAt([11.3, 19.6], -0.5)).toBe(11.3)
    expect(timeAt([11.3, 19.6], 1.5)).toBeCloseTo(19.6, 10)
  })
})

describe('trackUnits', () => {
  it('is the window length', () => {
    expect(trackUnits([0, 10])).toBe(10)
    expect(trackUnits([46.7, 55.4])).toBeCloseTo(8.7, 10)
  })

  it('is never fewer than 8', () => {
    expect(trackUnits([1, 3])).toBe(8)
  })
})

describe('feature windows', () => {
  it('has a window for every slug, each running forward', () => {
    expect(FEATURE_SLUGS).toHaveLength(6)
    for (const slug of FEATURE_SLUGS) {
      const [start, end] = FEATURES[slug].window
      expect(end).toBeGreaterThan(start)
    }
  })

  it('keeps the timeline order with no overlap, after the home window starts', () => {
    expect(HOME_WINDOW).toEqual([0, 10])
    for (let i = 1; i < FEATURE_SLUGS.length; i++) {
      const before = FEATURES[FEATURE_SLUGS[i - 1]].window
      const after = FEATURES[FEATURE_SLUGS[i]].window
      expect(after[0]).toBeGreaterThan(before[1])
    }
  })

  it('uses the prototype times', () => {
    expect(FEATURES.attendance.window).toEqual([1.9, 10])
    expect(FEATURES.tests.window).toEqual([11.3, 19.6])
    expect(FEATURES.marking.window).toEqual([20.4, 29.2])
    expect(FEATURES.ca.window).toEqual([29.6, 37.3])
    expect(FEATURES.revision.window).toEqual([37.6, 46.4])
    expect(FEATURES.assistant.window).toEqual([46.7, 55.4])
  })
})
