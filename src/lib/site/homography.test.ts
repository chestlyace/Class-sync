import { describe, expect, it } from 'vitest'
import { homography } from './homography'

// The laptop screen's corners in the photo, from the approved prototype
const QUAD: [[number, number], [number, number], [number, number], [number, number]] = [
  [290.7, 24.9],
  [818.5, 63.2],
  [764.9, 435.4],
  [233.9, 384.3],
]

describe('homography', () => {
  const { matrix3d, project } = homography(QUAD, 560, 350)

  it('maps the screen corners onto the photo corners', () => {
    const corners: Array<[[number, number], [number, number]]> = [
      [[0, 0], QUAD[0]],
      [[560, 0], QUAD[1]],
      [[560, 350], QUAD[2]],
      [[0, 350], QUAD[3]],
    ]
    for (const [from, to] of corners) {
      const [x, y] = project(from[0], from[1])
      expect(x).toBeCloseTo(to[0], 2)
      expect(y).toBeCloseTo(to[1], 2)
    }
  })

  it('puts the centre of the screen inside the quad', () => {
    const [x, y] = project(280, 175)
    expect(x).toBeGreaterThan(233.9)
    expect(x).toBeLessThan(818.5)
    expect(y).toBeGreaterThan(24.9)
    expect(y).toBeLessThan(435.4)
  })

  it('builds a 16 value matrix3d', () => {
    expect(matrix3d.startsWith('matrix3d(')).toBe(true)
    expect(matrix3d.endsWith(')')).toBe(true)
    const values = matrix3d.slice('matrix3d('.length, -1).split(',').map(Number)
    expect(values).toHaveLength(16)
    expect(values.every(Number.isFinite)).toBe(true)
    // translation carries the top-left corner; the z row and column are the identity
    expect(values[12]).toBe(290.7)
    expect(values[13]).toBe(24.9)
    expect(values[10]).toBe(1)
    expect(values[15]).toBe(1)
  })
})
