/** The timeline time for a scroll progress through a window; progress outside 0..1 is clamped. */
export function timeAt(window: readonly [number, number], progress: number): number {
  const p = Math.min(1, Math.max(0, progress))
  return window[0] * (1 - p) + window[1] * p
}

/** How many scroll units a window needs: its length, and never fewer than 8. */
export function trackUnits(window: readonly [number, number]): number {
  return Math.max(8, window[1] - window[0])
}
