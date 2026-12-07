import { sql } from 'drizzle-orm'
import { index, jsonb, pgTable, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core'
import { user } from './auth'
import { class_ } from './class'
import { course } from './course'

/**
 * The in-app inbox: the notifications worth checking later (assignments, marks, class changes,
 * new notes), written when their push is sent. A row keeps the push kind and its variables, not
 * the text, so it is shown in the reader's language at the time they read it. `inbox_key` is the
 * push tag (a later push with the same tag replaces the item and makes it unread again); for
 * grouped kinds it adds the kind and the day, so there is one item per course per day.
 */
export const notification = pgTable(
  'notification',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    courseId: text('course_id').references(() => course.id, { onDelete: 'cascade' }),
    classId: text('class_id').references(() => class_.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull(),
    inboxKey: text('inbox_key').notNull(),
    vars: jsonb('vars').notNull(),
    url: text('url').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    readAt: timestamp('read_at', { withTimezone: true }),
  },
  (t) => [
    uniqueIndex('notification_user_key_idx').on(t.userId, t.inboxKey),
    index('notification_user_updated_idx').on(t.userId, t.updatedAt.desc()),
    index('notification_user_unread_idx')
      .on(t.userId)
      .where(sql`${t.readAt} is null`),
  ],
)
