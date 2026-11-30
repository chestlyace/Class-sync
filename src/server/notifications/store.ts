import { sql } from 'drizzle-orm'
import { config } from '@/server/core/config'
import type { Db } from '@/server/db'
import { notification } from '@/server/db/schema'
import { pushVarsOf, type PushKind, type PushVars } from '@/server/push/payload'
import type { PushItem } from '@/server/push/send'

/**
 * The push kinds worth checking later, which also land in the in-app inbox. Everything else
 * (check-in open, test started, class starting soon, due-soon reminders...) is in the moment and
 * stays push-only, so the inbox never fills up with routine alerts.
 */
export const INBOX_KINDS: ReadonlySet<PushKind> = new Set<PushKind>([
  'assignmentPublished',
  'gradesReleased',
  'testResultsReleased',
  'classCancelled',
  'classReinstated',
  'classMoved',
  'classMakeUp',
  'classWentOnline',
  'classWentOnCampus',
  'timetableChanged',
  'colleagueJoinedClass',
  'notesAdded',
  'topicReleased',
])

/** Kinds kept as one item per course per day ("New notes were added"), not one per event. */
export const GROUPED_KINDS: ReadonlySet<PushKind> = new Set<PushKind>(['notesAdded', 'topicReleased'])

const DATE_VARS = ['closesAt', 'dueAt', 'startsAt', 'day', 'newDay'] as const

/** The calendar day of `at` in the app's time zone, as YYYY-MM-DD. */
function dayOf(at: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: config.timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(at)
}

/**
 * The item a push lands on: its tag, so a later push with the same tag replaces it (as on the
 * device); for grouped kinds also the kind and the day. Notes and topics share the push tag
 * `notes-<courseId>`, so the kind keeps them apart.
 */
export function inboxKey(kind: PushKind, tag: string, at: Date): string {
  return GROUPED_KINDS.has(kind) ? `${kind}:${tag}:${dayOf(at)}` : tag
}

/** Push variables as stored in jsonb: dates become ISO strings. */
export function serializeVars(vars: PushVars): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(vars)) {
    if (value === undefined) continue
    out[key] = value instanceof Date ? value.toISOString() : value
  }
  return out
}

/** Stored variables back as `PushVars`, with the date fields as `Date`s again. */
export function reviveVars(json: unknown): PushVars {
  const vars = { ...(json as Record<string, unknown>) }
  for (const key of DATE_VARS) {
    const value = vars[key]
    if (typeof value === 'string') vars[key] = new Date(value)
  }
  return vars as unknown as PushVars
}

/**
 * Writes the inbox items for these pushes, in one statement. Only inbox kinds built with
 * `pushPayload` are kept. An existing item with the same key takes the new kind, text variables
 * and link, rises to the top and is unread again. Returns the number of items written.
 */
export async function recordInbox(db: Db, items: PushItem[], at: Date): Promise<number> {
  // One row per (user, key): Postgres refuses to update the same row twice in one statement, so
  // the last push for a key wins, as it would on the device.
  const rows = new Map<string, typeof notification.$inferInsert>()
  for (const { userId, payload } of items) {
    if (!INBOX_KINDS.has(payload.kind)) continue
    const vars = pushVarsOf(payload)
    if (!vars) continue
    const key = inboxKey(payload.kind, payload.tag, at)
    rows.set(`${userId}\u0000${key}`, {
      userId,
      courseId: vars.courseId ?? null,
      classId: vars.classId ?? null,
      kind: payload.kind,
      inboxKey: key,
      vars: serializeVars(vars),
      url: payload.url,
      createdAt: at,
      updatedAt: at,
      readAt: null,
    })
  }
  if (rows.size === 0) return 0
  const written = await db
    .insert(notification)
    .values([...rows.values()])
    .onConflictDoUpdate({
      target: [notification.userId, notification.inboxKey],
      set: {
        kind: sql`excluded.kind`,
        vars: sql`excluded.vars`,
        url: sql`excluded.url`,
        courseId: sql`excluded.course_id`,
        classId: sql`excluded.class_id`,
        updatedAt: sql`excluded.updated_at`,
        readAt: sql`null`,
      },
    })
    .returning({ id: notification.id })
  return written.length
}
