import { and, asc, eq, gt, inArray, lt, notExists, sql } from 'drizzle-orm'
import type { Db } from '@/server/db'
import { assignmentAttachment, file, resource, submissionFile } from '@/server/db/schema'
import { getStorage } from './storage'

/** A file nothing uses is kept this long after its upload started, so a form still open can attach it. */
export const UNUSED_FILE_AGE_MS = 24 * 60 * 60 * 1000
/** Files removed together: one transaction, its storage calls in parallel. */
const REMOVE_BATCH = 20
/** Files one daily run looks at; the rest wait for the next run. */
const MAX_FILES_PER_RUN = 1000

/** Nothing references the file: no assignment attachment, no submitted answer, no course note. */
function isUnused(db: Db) {
  return and(
    notExists(db.select({ one: sql`1` }).from(assignmentAttachment).where(eq(assignmentAttachment.fileId, file.id))),
    notExists(db.select({ one: sql`1` }).from(submissionFile).where(eq(submissionFile.fileId, file.id))),
    notExists(db.select({ one: sql`1` }).from(resource).where(eq(resource.fileId, file.id))),
  )
}

/**
 * Removes those of the given files that nothing uses, object and row, and returns how many went.
 *
 * Attaching a file locks its row (assertConfirmedFilesOwnedBy, claimResourceFile, the foreign keys), so
 * the rows are locked first and checked in a second statement, which sees every link committed before
 * the lock. A file being attached right now is skipped; an attach that comes later waits, then finds the
 * file gone. A file whose object can't be removed keeps its row, so the daily run tries it again.
 */
export async function removeUnusedFiles(db: Db, fileIds: string[]): Promise<number> {
  const storage = getStorage()
  let removed = 0
  for (let i = 0; i < fileIds.length; i += REMOVE_BATCH) {
    const batch = fileIds.slice(i, i + REMOVE_BATCH)
    removed += await db.transaction(async (tx) => {
      const locked = await tx
        .select({ id: file.id })
        .from(file)
        .where(inArray(file.id, batch))
        .for('update', { skipLocked: true })
      if (locked.length === 0) return 0
      const lockedIds = locked.map((f) => f.id)
      const unused = await tx
        .select({ id: file.id, storageKey: file.storageKey })
        .from(file)
        .where(and(inArray(file.id, lockedIds), isUnused(tx)))
      const gone: string[] = []
      await Promise.all(
        unused.map(async (f) => {
          try {
            await storage.remove(f.storageKey)
            gone.push(f.id)
          } catch (err) {
            console.error('[files] could not remove a stored object', f.storageKey, err)
          }
        }),
      )
      if (gone.length > 0) await tx.delete(file).where(inArray(file.id, gone))
      return gone.length
    })
  }
  return removed
}

/**
 * The daily clean-up: removes files uploaded more than UNUSED_FILE_AGE_MS before `at` that nothing uses
 * (replaced in a hand-in or an assignment, or never attached), in batches, at most `limit` per run.
 */
export async function pruneUnusedFiles(
  db: Db,
  at: Date,
  { limit = MAX_FILES_PER_RUN }: { limit?: number } = {},
): Promise<number> {
  const cutoff = new Date(at.getTime() - UNUSED_FILE_AGE_MS)
  let removed = 0
  let after = ''
  for (let seen = 0; seen < limit; ) {
    // By id, past the last one seen: a file whose object can't be removed is not picked again this run.
    const batch = await db
      .select({ id: file.id })
      .from(file)
      .where(and(gt(file.id, after), lt(file.createdAt, cutoff), isUnused(db)))
      .orderBy(asc(file.id))
      .limit(Math.min(REMOVE_BATCH, limit - seen))
    if (batch.length === 0) break
    removed += await removeUnusedFiles(
      db,
      batch.map((f) => f.id),
    )
    seen += batch.length
    after = batch[batch.length - 1]!.id
  }
  return removed
}
