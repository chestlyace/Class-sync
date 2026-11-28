import { describe, expect, it } from 'vitest'
import { inRanges, stepAt, typedAt } from './steps'

describe('stepAt', () => {
  const steps = [
    [0, 'wait'],
    [12.15, 'q'],
    [17.7, 'done'],
  ] as const

  it('holds each value until the next step begins', () => {
    expect(stepAt(0, steps)).toBe('wait')
    expect(stepAt(12.14, steps)).toBe('wait')
    expect(stepAt(12.15, steps)).toBe('q')
    expect(stepAt(17.69, steps)).toBe('q')
    expect(stepAt(17.7, steps)).toBe('done')
    expect(stepAt(99, steps)).toBe('done')
  })

  it('gives the first value before the first step', () => {
    expect(stepAt(-1, steps)).toBe('wait')
  })
})

describe('inRanges', () => {
  it('includes the start and excludes the end of each range', () => {
    const ranges = [
      [11.38, 12.6],
      [26.68, 27.75],
    ] as const
    expect(inRanges(11.37, ranges)).toBe(false)
    expect(inRanges(11.38, ranges)).toBe(true)
    expect(inRanges(12.6, ranges)).toBe(false)
    expect(inRanges(27, ranges)).toBe(true)
    expect(inRanges(27.75, ranges)).toBe(false)
  })
})

describe('typedAt', () => {
  const line = 'Give an example next time you explain 2NF.'

  it('types nothing before the start and everything from the end', () => {
    expect(typedAt(line, 23.9, 24.0, 24.9)).toBe('')
    expect(typedAt(line, 24.0, 24.0, 24.9)).toBe('')
    expect(typedAt(line, 24.9, 24.0, 24.9)).toBe(line)
    expect(typedAt(line, 30, 24.0, 24.9)).toBe(line)
  })

  it('types evenly in between, to whole characters', () => {
    // Halfway: 42 characters, 21 typed.
    expect(line.length).toBe(42)
    expect(typedAt(line, 24.45, 24.0, 24.9)).toBe(line.slice(0, 21))
    expect(typedAt('partial dependency', 43.45, 43.1, 43.8)).toBe('partial d')
  })
})
