import { now } from '@/server/core/clock'
import { db } from '@/server/db'
import { pruneUnusedFiles } from './cleanup'

export function pruneUnusedFilesDefault(): Promise<number> {
  return pruneUnusedFiles(db, now())
}
