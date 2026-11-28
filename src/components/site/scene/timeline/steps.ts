/**
 * Small pure helpers for `applyState`: which step of a sequence the moment is in, whether it is
 * inside one of a few time ranges, and how much of a typed line shows.
 */

/** A value that holds from `from` until the next step's `from`. */
export type Step<V> = readonly [from: number, value: V]

/**
 * The value of the last step that has begun at time t (steps in time order). Before the first
 * step, the first value.
 */
export function stepAt<V>(t: number, steps: readonly Step<V>[]): V {
  let value = steps[0][1]
  for (const [from, v] of steps) {
    if (t >= from) value = v
    else break
  }
  return value
}

/** A stretch of time [from, to). */
export type Range = readonly [from: number, to: number]

/** True while t is inside any of the ranges. */
export function inRanges(t: number, ranges: readonly Range[]): boolean {
  return ranges.some(([from, to]) => t >= from && t < to)
}

/**
 * The part of `text` typed by time t, typing evenly from `from` (nothing) to `to` (all of it), as
 * the prototype's `typed()`. Rounded to whole characters.
 */
export function typedAt(text: string, t: number, from: number, to: number): string {
  const n = text.length
  const count = Math.round(Math.min(n, Math.max(0, ((t - from) * n) / (to - from))))
  return text.slice(0, count)
}
