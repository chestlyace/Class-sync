type P = [number, number]

/**
 * Maps a w x h rectangle onto a quadrilateral in perspective (corners in order: top-left, top-right,
 * bottom-right, bottom-left). Returns the CSS `matrix3d` that does it (with transform-origin 0 0)
 * and a `project` helper that gives the point a rectangle coordinate lands on.
 */
export function homography(
  quad: [P, P, P, P],
  w: number,
  h: number,
): { matrix3d: string; project(x: number, y: number): [number, number] } {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = quad
  const dx1 = x1 - x2
  const dx2 = x3 - x2
  const sx = x0 - x1 + x2 - x3
  const dy1 = y1 - y2
  const dy2 = y3 - y2
  const sy = y0 - y1 + y2 - y3
  const den = dx1 * dy2 - dx2 * dy1
  const g = (sx * dy2 - dx2 * sy) / den
  const k = (dx1 * sy - sx * dy1) / den
  const a = x1 - x0 + g * x1
  const b = x3 - x0 + k * x3
  const d = y1 - y0 + g * y1
  const e = y3 - y0 + k * y3

  const matrix3d = `matrix3d(${[a / w, d / w, 0, g / w, b / h, e / h, 0, k / h, 0, 0, 1, 0, x0, y0, 0, 1].join(',')})`

  return {
    matrix3d,
    project(x, y) {
      const u = x / w
      const v = y / h
      const q = g * u + k * v + 1
      return [(a * u + b * v + x0) / q, (d * u + e * v + y0) / q]
    },
  }
}
