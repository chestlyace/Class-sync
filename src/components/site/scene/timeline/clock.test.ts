import { describe, expect, it } from 'vitest'
import { clockAt, testElapsedAt, timeLeftAt } from './clock'

describe('clockAt', () => {
  it('holds at 08:00:00 before check-in, then counts ten seconds', () => {
    expect(clockAt(0)).toBe('08:00:00')
    expect(clockAt(1.19)).toBe('08:00:00')
    expect(clockAt(1.2)).toBe('08:00:00')
    expect(clockAt(3.7)).toBe('08:00:05')
    expect(clockAt(6.2)).toBe('08:00:10')
    expect(clockAt(7.3)).toBe('08:00:10')
  })

  it('jumps to 08:03 while the room fills', () => {
    expect(clockAt(7.4)).toBe('08:03:00')
    expect(clockAt(10)).toBe('08:03:00')
  })

  it('runs the test from 08:20 to 08:40', () => {
    expect(clockAt(10.4)).toBe('08:20:00')
    expect(clockAt(17.7)).toBe('08:40:00')
  })

  it('reads the later chapters', () => {
    expect(clockAt(21)).toBe('09:00:00')
    expect(clockAt(30)).toBe('09:10:00')
    expect(clockAt(40)).toBe('19:30:00')
    expect(clockAt(54.5)).toBe('21:15:00')
  })
})

describe('testElapsedAt', () => {
  it('follows the keyframes and stops at 20 minutes', () => {
    expect(testElapsedAt(11)).toBe(0)
    expect(testElapsedAt(12.6)).toBeCloseTo(250)
    expect(testElapsedAt(12.3)).toBeCloseTo(125)
    expect(testElapsedAt(30)).toBe(1200)
  })
})

describe('timeLeftAt', () => {
  it('counts the 20 minutes down with the class clock', () => {
    expect(timeLeftAt(0)).toBe('20:00')
    expect(timeLeftAt(12.6)).toBe('15:50')
    expect(timeLeftAt(13.6)).toBe('15:00')
    expect(timeLeftAt(17.7)).toBe('00:00')
    expect(timeLeftAt(40)).toBe('00:00')
  })
})
