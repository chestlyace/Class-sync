import { assistant } from './assistant'
import { ca } from './ca'
import { checkIn } from './check-in'
import { marking } from './marking'
import { revision } from './revision'
import { test } from './test'
import type { Chapter } from './types'

/**
 * The class, in order. Each chapter places its tweens at absolute times on the one master
 * timeline, so a page only chooses which stretch of it to play (its window).
 */
export const CHAPTERS: readonly Chapter[] = [checkIn, test, marking, ca, revision, assistant]
