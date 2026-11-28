import { describe, expect, it } from 'vitest'
import { computeLayout, phoneBox, phoneScale, type Layout, type Viewport } from './layout'

type Case = Viewport & { wide: boolean }

// `wide` is what the engine's media query (min-width: 900px) reports at that width.
const VIEWPORTS: Case[] = [
  { width: 1440, height: 900, wide: true },
  { width: 900, height: 700, wide: true },
  { width: 899, height: 700, wide: false },
  { width: 390, height: 844, wide: false },
]

function numbersIn(value: unknown): number[] {
  if (typeof value === 'number') return [value]
  if (value && typeof value === 'object') return Object.values(value).flatMap(numbersIn)
  return []
}

describe('computeLayout', () => {
  it('takes the layout from the media query, not from the width', () => {
    expect(computeLayout({ width: 900, height: 700 }, true).wide).toBe(true)
    expect(computeLayout({ width: 900, height: 700 }, false).wide).toBe(false)
    // A zoomed, fractional width can round innerWidth up to 900 while the query still says narrow.
    const narrow = computeLayout({ width: 900, height: 700 }, false)
    expect(narrow.p1.x).toBe(0)
    expect(narrow.f1.x).toBe(0)
  })

  it.each(VIEWPORTS)('gives finite numbers at $width x $height', (viewport) => {
    const values = numbersIn(computeLayout(viewport, viewport.wide))
    expect(values.length).toBeGreaterThan(40)
    for (const v of values) expect(Number.isFinite(v)).toBe(true)
  })

  it.each(VIEWPORTS)('keeps the phone inside the viewport at $width x $height', (viewport) => {
    const layout = computeLayout(viewport, viewport.wide)
    for (const key of ['f0', 'f1', 'f4'] as const) {
      const box = phoneBox(viewport, layout[key])
      expect(box.left, key).toBeGreaterThanOrEqual(0)
      expect(box.top, key).toBeGreaterThanOrEqual(0)
      expect(box.right, key).toBeLessThanOrEqual(viewport.width)
      expect(box.bottom, key).toBeLessThanOrEqual(viewport.height)
    }
  })

  it.each(VIEWPORTS)('steps both devices back for the room at $width x $height', (viewport) => {
    const layout = computeLayout(viewport, viewport.wide)
    expect(layout.p4.s).toBeLessThan(layout.p1.s)
    expect(layout.f4.s).toBeLessThan(layout.f1.s)
  })

  it('puts the projector left of the phone when wide, above it when narrow', () => {
    for (const viewport of VIEWPORTS) {
      const layout: Layout = computeLayout(viewport, viewport.wide)
      if (layout.wide) expect(layout.p1.x).toBeLessThan(layout.f1.x)
      else {
        expect(layout.p1.y).toBeLessThan(layout.f1.y)
        expect(layout.p1.x).toBe(0)
        expect(layout.f1.x).toBe(0)
      }
    }
  })

  it('matches the prototype at 1440 x 900', () => {
    const layout = computeLayout({ width: 1440, height: 900 }, true)
    expect(layout.phoneScale).toBe(1)
    expect(layout.p0).toEqual({ x: expect.closeTo(374.4, 6), y: expect.closeTo(-63, 6), s: 1, rx: 3, ry: -16, rz: 0 })
    expect(layout.f0.x).toBeCloseTo(122.4)
    expect(layout.f0.y).toBeCloseTo(135)
    expect(layout.f0.s).toBeCloseTo(0.8)
    expect(layout.f0.rz).toBe(-5)
    expect(layout.p1.x).toBeCloseTo(-244.8)
    expect(layout.p1.y).toBeCloseTo(-36)
    expect(layout.p1.s).toBeCloseTo(1.1)
    expect(layout.f1.x).toBeCloseTo(360)
    expect(layout.f1.y).toBeCloseTo(-9)
    expect(layout.f1.s).toBeCloseTo(1)
    expect(layout.p4.s).toBeCloseTo(0.72)
    expect(layout.f4.s).toBeCloseTo(0.56)
  })

  it('shrinks the wide phone on a short screen (900 x 700)', () => {
    const layout = computeLayout({ width: 900, height: 700 }, true)
    expect(layout.phoneScale).toBeCloseTo(510 / 556)
    expect(layout.f1.s).toBeCloseTo(510 / 556)
    expect(layout.f1.x).toBeCloseTo(225)
    expect(layout.f4.s).toBeCloseTo((0.56 * 510) / 556)
  })

  it('matches the prototype on a phone (390 x 844)', () => {
    const layout = computeLayout({ width: 390, height: 844 }, false)
    expect(layout.p0.y).toBeCloseTo(143.48)
    expect(layout.p1.y).toBeCloseTo(-211)
    expect(layout.f1.y).toBeCloseTo(92.84)
    expect(layout.f1.s).toBeCloseTo((844 * 0.46) / 556)
    expect(layout.f4.s).toBeCloseTo((844 * 0.27) / 556)
    expect(layout.f0.x).toBeCloseTo(85.8)
    expect(layout.f0.s).toBeCloseTo(0.44)
  })

  it('caps the narrow phone scales on a tall screen', () => {
    const layout = computeLayout({ width: 600, height: 1400 }, false)
    expect(layout.f1.s).toBeCloseTo(0.8)
    expect(layout.f4.s).toBeCloseTo(0.42)
  })
})

describe('phoneScale', () => {
  it('is 1 on tall screens and shrinks on short ones', () => {
    expect(phoneScale(900)).toBe(1)
    expect(phoneScale(746)).toBeCloseTo(1)
    expect(phoneScale(700)).toBeCloseTo(510 / 556)
  })
})
