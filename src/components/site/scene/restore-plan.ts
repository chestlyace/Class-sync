/**
 * What putting an element back to its recorded state takes, as a pure function over plain records
 * (property or attribute name → value; an absent attribute is `null`). Used by server-state.ts for
 * both inline style properties and attributes.
 */

export type NameValues = ReadonlyMap<string, string | null>

export type RestorePlan = {
  /** Names to write again with their recorded value. */
  set: ReadonlyArray<readonly [name: string, value: string]>
  /** Names to remove: added since the record, or absent from it. */
  remove: readonly string[]
}

/**
 * Compares what an element had when it was recorded (`before`) with what it has now (`now`):
 * everything added since goes, everything changed goes back. Names in `keep` are left as they are
 * now (values someone else owns and may legitimately have changed since the record).
 */
export function restorePlan(before: NameValues, now: NameValues, keep: ReadonlySet<string> = new Set()): RestorePlan {
  const set: Array<readonly [string, string]> = []
  const remove: string[] = []
  for (const [name, value] of now) {
    if (keep.has(name) || value === null) continue
    if (!before.has(name) || before.get(name) === null) remove.push(name)
  }
  for (const [name, value] of before) {
    if (keep.has(name)) continue
    if (value === null) {
      if (now.get(name) != null && !remove.includes(name)) remove.push(name)
    } else if (now.get(name) !== value) {
      set.push([name, value])
    }
  }
  return { set, remove }
}
