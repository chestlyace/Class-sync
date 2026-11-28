/**
 * The class clock shown under the captions and in the phone's status bar, as a pure function of
 * timeline time (the prototype's `state(t)` clock). The whole day is here, so later chapters only
 * read it.
 */

const clamp = (min: number, max: number, v: number) => Math.min(max, Math.max(min, v))
/** gsap.utils.mapRange, without importing GSAP. */
const mapRange = (inMin: number, inMax: number, outMin: number, outMax: number, v: number) =>
  outMin + ((v - inMin) * (outMax - outMin)) / (inMax - inMin)
const pad = (n: number) => String(n).padStart(2, '0')
/** MM:SS for a number of seconds past the hour. */
const minSec = (seconds: number) => `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`

/** Class time during the test: slow while something is being shown, fast in between. */
const KF: ReadonlyArray<readonly [number, number]> = [
  [12.0, 0],
  [12.6, 250],
  [13.6, 300],
  [13.9, 530],
  [15.2, 590],
  [15.6, 660],
  [16.9, 720],
  [17.5, 1195],
  [17.7, 1200],
]

/** Seconds of the 20-minute test that have gone by at timeline time t (0 to 1200). */
export function testElapsedAt(t: number): number {
  if (t <= KF[0][0]) return 0
  for (let i = 1; i < KF.length; i++) {
    if (t <= KF[i][0]) {
      const a = KF[i - 1]
      const b = KF[i]
      return a[1] + ((b[1] - a[1]) * (t - a[0])) / (b[0] - a[0])
    }
  }
  return 1200
}

/** The test's countdown as MM:SS at timeline time t (20:00 down to 00:00), on the phone and the laptop. */
export function timeLeftAt(t: number): string {
  return minSec(1200 - Math.round(testElapsedAt(t)))
}

/** The clock as HH:MM:SS at timeline time t. */
export function clockAt(t: number): string {
  if (t < 1.2) return '08:00:00'
  if (t < 7.4) return '08:00:' + pad(Math.round(clamp(0, 10, mapRange(1.2, 6.2, 0, 10, t))))
  if (t < 10.4) return '08:03:00'
  if (t < 20.6) return '08:' + minSec(20 * 60 + Math.round(testElapsedAt(t)))
  if (t < 29.9) return '09:' + minSec(Math.round(clamp(0, 540, mapRange(21, 27.2, 0, 540, t))))
  if (t >= 46.9) return '21:' + minSec(10 * 60 + Math.round(clamp(0, 300, mapRange(47, 54.5, 0, 300, t))))
  if (t >= 39.6) return '19:' + minSec(30 * 60 + Math.round(clamp(0, 600, mapRange(40, 46, 0, 600, t))))
  return '09:' + minSec(600 + Math.round(clamp(0, 150, mapRange(30, 36.5, 0, 150, t))))
}
