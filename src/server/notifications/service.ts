import { and, count, desc, eq, isNull, lt } from 'drizzle-orm'
import { createTranslator } from 'next-intl'
import { AppError } from '@/server/core/errors'
import type { Ctx, Locale } from '@/server/core/context'
import { db as defaultDb, type Db } from '@/server/db'
import { notification } from '@/server/db/schema'
import { pushPayload, type PushKind } from '@/server/push/payload'
import { GROUPED_KINDS, reviveVars } from './store'
import en from '../../../messages/en.json'
import fr from '../../../messages/fr.json'

const allMessages = { en, fr } as const

/** One inbox item, rendered in the reader's current language. */
export type InboxItem = {
  id: string
  kind: PushKind
  title: string
  body: string
  url: string
  /** When it last changed (a replaced or grouped item moves up). */
  at: Date
  unread: boolean
}

/** Items are deleted this many days after they last changed. */
export const INBOX_RETENTION_DAYS = 90

const DEFAULT_LIMIT = 20
const MAX_LIMIT = 50
const DAY_MS = 86_400_000

type Row = typeof notification.$inferSelect

function render(row: Row, locale: Locale): InboxItem {
  const kind = row.kind as PushKind
  const vars = reviveVars(row.vars)
  let title: string
  let body: string
  if (GROUPED_KINDS.has(kind)) {
    const t = createTranslator({ locale, messages: allMessages[locale], namespace: 'notifications.grouped' })
    title = (vars.courseTitle ?? '').trim()
    body = t(kind as 'notesAdded' | 'topicReleased')
  } else {
    ;({ title, body } = pushPayload(kind, locale, vars))
  }
  return { id: row.id, kind, title, body, url: row.url, at: row.updatedAt, unread: row.readAt === null }
}

/** How many of my items I haven't read. */
export async function unreadCount(ctx: Ctx): Promise<number> {
  const [row] = await ctx.db
    .select({ n: count() })
    .from(notification)
    .where(and(eq(notification.userId, ctx.user.id), isNull(notification.readAt)))
  return row?.n ?? 0
}

/** My items, newest first, `limit` at a time; `before` continues after the last one shown. */
export async function listNotifications(
  ctx: Ctx,
  opts: { limit?: number; before?: Date; unreadOnly?: boolean } = {},
): Promise<{ items: InboxItem[]; more: boolean }> {
  const limit = Math.min(Math.max(1, Math.floor(opts.limit ?? DEFAULT_LIMIT)), MAX_LIMIT)
  const before = opts.before && !Number.isNaN(opts.before.getTime()) ? opts.before : undefined
  const rows = await ctx.db
    .select()
    .from(notification)
    .where(
      and(
        eq(notification.userId, ctx.user.id),
        before ? lt(notification.updatedAt, before) : undefined,
        opts.unreadOnly ? isNull(notification.readAt) : undefined,
      ),
    )
    .orderBy(desc(notification.updatedAt), desc(notification.id))
    .limit(limit + 1)
  return { items: rows.slice(0, limit).map((r) => render(r, ctx.user.locale)), more: rows.length > limit }
}

/** Marks one of my items read. Someone else's (or a missing) item is NOT_FOUND. Idempotent. */
export async function markRead(ctx: Ctx, id: string): Promise<void> {
  if (typeof id !== 'string' || id === '') throw new AppError('NOT_FOUND', 'Notification not found')
  const [row] = await ctx.db
    .select({ readAt: notification.readAt })
    .from(notification)
    .where(and(eq(notification.id, id), eq(notification.userId, ctx.user.id)))
  if (!row) throw new AppError('NOT_FOUND', 'Notification not found')
  if (row.readAt) return
  await ctx.db
    .update(notification)
    .set({ readAt: new Date() })
    .where(and(eq(notification.id, id), eq(notification.userId, ctx.user.id), isNull(notification.readAt)))
}

/** Marks all my items read; returns how many were unread. */
export async function markAllRead(ctx: Ctx): Promise<number> {
  const updated = await ctx.db
    .update(notification)
    .set({ readAt: new Date() })
    .where(and(eq(notification.userId, ctx.user.id), isNull(notification.readAt)))
    .returning({ id: notification.id })
  return updated.length
}

/** Daily housekeeping: deletes items that haven't changed for INBOX_RETENTION_DAYS. */
export async function pruneNotifications(db: Db = defaultDb, at: Date = new Date()): Promise<number> {
  const cutoff = new Date(at.getTime() - INBOX_RETENTION_DAYS * DAY_MS)
  const deleted = await db
    .delete(notification)
    .where(lt(notification.updatedAt, cutoff))
    .returning({ id: notification.id })
  return deleted.length
}
