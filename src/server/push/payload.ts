import { createTranslator } from 'next-intl'
import { config } from '@/server/core/config'
import type { Locale } from '@/server/core/context'
import en from '../../../messages/en.json'
import fr from '../../../messages/fr.json'

const allMessages = { en, fr } as const

export type PushKind =
  | 'checkInOpened'
  | 'checkOutOpened'
  | 'testStarted'
  | 'notesAdded'
  | 'topicReleased'
  | 'assignmentPublished'
  | 'assignmentReminder'
  | 'gradesReleased'
  | 'testResultsReleased'
  | 'colleagueJoinedClass'
  | 'classSoonLecturer'
  | 'classSoon'
  | 'classCancelled'
  | 'classReinstated'
  | 'classMoved'
  | 'classWentOnline'
  | 'classWentOnCampus'
  | 'classMakeUp'
  | 'classMissedQuestion'
  | 'timetableChanged'
  | 'test'

export type PushPayload = { title: string; body: string; url: string; tag: string; kind: PushKind }

export type PushVars = {
  url: string
  /**
   * A newer notification with the same tag replaces the older one on the device, so it is one
   * per event (e.g. `assignment-<id>`): distinct notifications must never share a tag.
   */
  tag: string
  courseTitle?: string
  assignmentTitle?: string
  testTitle?: string
  itemTitle?: string
  topicTitle?: string
  className?: string
  colleagueName?: string
  closesAt?: Date
  dueAt?: Date
  /** A class's start (its time of day is shown as `start`). */
  startsAt?: Date
  /** The affected class's day. */
  day?: Date
  /** The day a class moved to, or a make-up is on. */
  newDay?: Date
  room?: string | null
  /** The course the notification is about: its inbox item is removed with the course. */
  courseId?: string
  /** The class it is about, when there is no course (e.g. a colleague joined the class). */
  classId?: string
}

/**
 * The variables each payload was built from, for the in-app inbox (which renders them again in the
 * reader's language). A WeakMap keeps them off the payload itself, so they are never sent to devices.
 */
const varsByPayload = new WeakMap<PushPayload, PushVars>()

/** The variables `pushPayload` built this payload from; undefined for a payload built by hand. */
export function pushVarsOf(payload: PushPayload): PushVars | undefined {
  return varsByPayload.get(payload)
}

const VAR_MAX = 150

/** Titles are user input: keep them on one line and bounded. */
function singleLine(value: string | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim().slice(0, VAR_MAX)
}

function formatTime(date: Date | undefined, locale: Locale): string {
  if (!date) return ''
  return new Intl.DateTimeFormat(locale, {
    timeZone: config.timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date)
}

function formatDate(date: Date | undefined, locale: Locale): string {
  if (!date) return ''
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, {
    timeZone: config.timeZone,
    day: 'numeric',
    month: 'short',
  }).format(date)
}

/** Weekday, day and month, e.g. "Mon 10 Nov" / "lun. 10 nov.". */
function formatDay(date: Date | undefined, locale: Locale): string {
  if (!date) return ''
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, {
    timeZone: config.timeZone,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(date)
}

/** Localized, mark-free text for one push notification. `url` must be an in-app path. */
export function pushPayload(kind: PushKind, locale: Locale, vars: PushVars): PushPayload {
  if (!vars.url.startsWith('/') || vars.url.startsWith('//')) {
    throw new Error(`pushPayload: url must be an in-app path, got "${vars.url}"`)
  }
  const t = createTranslator({ locale, messages: allMessages[locale], namespace: 'push' })
  const room = singleLine(vars.room ?? undefined)
  const body = t(kind, {
    time: formatTime(vars.closesAt, locale),
    date: formatDate(vars.dueAt, locale),
    test: singleLine(vars.testTitle),
    assignment: singleLine(vars.assignmentTitle),
    item: singleLine(vars.itemTitle),
    topic: singleLine(vars.topicTitle),
    class: singleLine(vars.className),
    colleague: singleLine(vars.colleagueName),
    start: formatTime(vars.startsAt, locale),
    day: formatDay(vars.day, locale),
    newDay: formatDay(vars.newDay, locale),
    room,
    hasRoom: room ? 'yes' : 'no',
    hasDay: vars.day ? 'yes' : 'no',
  })
  const title =
    kind === 'test'
      ? 'Clasync'
      : kind === 'colleagueJoinedClass'
        ? singleLine(vars.className)
        : singleLine(vars.courseTitle)
  const payload: PushPayload = { title, body, url: vars.url, tag: vars.tag, kind }
  varsByPayload.set(payload, vars)
  return payload
}
