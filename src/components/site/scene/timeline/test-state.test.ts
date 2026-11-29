import { describe, expect, it } from 'vitest'
import { classmateAnswersAt, myAnswersAt } from './test-state'

describe('myAnswersAt', () => {
  it('counts her answers as the test goes (prototype `mine`)', () => {
    expect(myAnswersAt(11.9)).toBe(0)
    // Questions 1 to 3 go by quickly after the start.
    expect(myAnswersAt(12.0)).toBe(0)
    expect(myAnswersAt(12.25)).toBe(1)
    expect(myAnswersAt(12.49)).toBe(3)
    expect(myAnswersAt(13.1)).toBe(3)
    // Question 4 is saved when she taps it, question 5 after the network comes back.
    expect(myAnswersAt(13.15)).toBe(4)
    expect(myAnswersAt(14.94)).toBe(4)
    expect(myAnswersAt(14.95)).toBe(5)
    expect(myAnswersAt(16.99)).toBe(5)
    // The last five go quickly, then all ten are handed in.
    expect(myAnswersAt(17.35)).toBe(7)
    expect(myAnswersAt(17.69)).toBe(9)
    expect(myAnswersAt(17.7)).toBe(10)
  })
})

describe('classmateAnswersAt', () => {
  it('follows the class clock, then shows the final count', () => {
    expect(classmateAnswersAt(11, 10.6, 10)).toBe(0)
    // 13.6 is 300 of 1200 seconds: a quarter of the pace.
    expect(classmateAnswersAt(13.6, 10.6, 10)).toBe(2)
    expect(classmateAnswersAt(13.6, 9.5, 9)).toBe(2)
    // 17.5 is 1195 s: 10.56 and 9.46 round down to 10 and 9, never past the final count.
    expect(classmateAnswersAt(17.5, 10.6, 10)).toBe(10)
    expect(classmateAnswersAt(17.5, 9.5, 9)).toBe(9)
    expect(classmateAnswersAt(17.7, 9.5, 9)).toBe(9)
  })
})
