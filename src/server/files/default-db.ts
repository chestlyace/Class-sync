import { now } from '@/server/core/clock'
import { db } from '@/server/db'
import { pruneUnusedFiles } from './cleanup'

/** The daily clean-up of unused files at the current time against the app database. */
export function pruneUnusedFilesDefault(): Promise<number> {
  return pruneUnusedFiles(db, now())
}
