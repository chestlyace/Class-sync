/**
 * When a transient mark shows (a finger tap on the phone, a pulse along the wire), recorded by
 * `tapAt` / `pulseAt` as chapters build the timeline and read by `applyState`, which shows each
 * mark only around its times. Keyed by the mark's element, so each mounted stage has its own
 * lists; the engine clears them before the chapters run, and a refresh only invalidates the
 * timeline (chapters do not run again), so the lists never grow on a rebuild.
 */
const timesByMark = new WeakMap<Element, number[]>()

export function clearMarkTimes(mark: Element): void {
  timesByMark.set(mark, [])
}

export function addMarkTime(mark: Element, at: number): void {
  const times = timesByMark.get(mark)
  if (!times) timesByMark.set(mark, [at])
  else if (!times.includes(at)) times.push(at)
}

export function markTimes(mark: Element): readonly number[] {
  return timesByMark.get(mark) ?? []
}
