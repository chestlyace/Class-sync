/**
 * When a finger taps the phone, recorded by `tapAt` as chapters build the timeline and read by
 * `applyState`, which shows the tap mark only around these times. Keyed by the tap element, so each
 * mounted stage has its own list; the engine clears it before the chapters run, and a refresh only
 * invalidates the timeline (chapters do not run again), so the list never grows on a rebuild.
 */
const timesByTap = new WeakMap<Element, number[]>()

export function clearTapTimes(tap: Element): void {
  timesByTap.set(tap, [])
}

export function addTapTime(tap: Element, at: number): void {
  const times = timesByTap.get(tap)
  if (!times) timesByTap.set(tap, [at])
  else if (!times.includes(at)) times.push(at)
}

export function tapTimes(tap: Element): readonly number[] {
  return timesByTap.get(tap) ?? []
}
