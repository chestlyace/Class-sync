import { describe, expect, it } from 'vitest'
import { barWidth, caRowLit, caTotalAt } from './ca-state'

describe('caTotalAt', () => {
  it('counts her CA up as her test mark lands, then adds the +1 (prototype `total`)', () => {
    expect(caTotalAt(0)).toBe(15.5)
    expect(caTotalAt(31.09)).toBe(15.5)
    // 31.1 to 31.6: 15.5 up to 23.5, to the half mark.
    expect(caTotalAt(31.1)).toBe(15.5)
    expect(caTotalAt(31.35)).toBe(19.5)
    expect(caTotalAt(31.59)).toBe(23.5)
    expect(caTotalAt(31.6)).toBe(23.5)
    // The CA poster (32.7) shows 23.5; the +1 lands at 33.22.
    expect(caTotalAt(32.7)).toBe(23.5)
    expect(caTotalAt(33.21)).toBe(23.5)
    expect(caTotalAt(33.22)).toBe(24.5)
    expect(caTotalAt(55)).toBe(24.5)
  })
})

describe('caRowLit', () => {
  it('lights the Tests line as her mark lands', () => {
    expect(caRowLit(31.09, 2)).toBe(false)
    expect(caRowLit(31.1, 2)).toBe(true)
    expect(caRowLit(31.74, 2)).toBe(true)
    expect(caRowLit(31.75, 2)).toBe(false)
    expect(caRowLit(31.3, 1)).toBe(false)
  })

  it('lights each line in turn from 32.1, 0.22 apart', () => {
    expect(caRowLit(32.1, 0)).toBe(true)
    expect(caRowLit(32.45, 0)).toBe(false)
    expect(caRowLit(32.33, 1)).toBe(true)
    // At the CA poster (32.7) only the Tests line is lit.
    expect([0, 1, 2, 3].map((i) => caRowLit(32.7, i))).toEqual([false, false, true, false])
    expect(caRowLit(32.8, 3)).toBe(true)
  })

  it('lights Participation at the +1 tap', () => {
    expect(caRowLit(33.22, 3)).toBe(true)
    expect(caRowLit(33.69, 3)).toBe(true)
    expect(caRowLit(33.7, 3)).toBe(false)
  })
})

describe('barWidth', () => {
  it('is the share of the whole, in percent', () => {
    expect(barWidth(0, 10)).toBe('0%')
    expect(barWidth(8, 10)).toBe('80%')
    expect(barWidth(3, 5)).toBe('60%')
    expect(barWidth(7.5, 10)).toBe('75%')
  })
})
