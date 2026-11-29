import { describe, expect, it } from 'vitest'
import { confirmedBar } from './marking-state'

describe('confirmedBar', () => {
  it('is the share of the 38 who sat the test, to four places', () => {
    expect(confirmedBar(9)).toBe('23.6842%')
    expect(confirmedBar(10)).toBe('26.3158%')
    expect(confirmedBar(38)).toBe('100.0000%')
  })
})
