import { and, asc, count, desc, eq, gt, inArray, isNotNull, isNull, max, sql } from 'drizzle-orm'
import { createElement } from 'react'
import { isAssignmentMarkingOn } from '@/server/ai/config'
import { now } from '@/server/core/clock'
import { config } from '@/server/core/config'
import type { Ctx } from '@/server/core/context'
import { AppError } from '@/server/core/errors'
import { requireRole } from '@/server/core/guards'
import { courseRosterQuery } from '@/server/courses/roster'
import { requireCourseOwner, type CourseSummary } from '@/server/courses/service'
import type { Db } from '@/server/db'
import {
  assignment,
  assignmentAttachment,
  assignmentReminder,
  classStudent,
  LATE_POLICIES,
  submission,
  submissionFile,
  SUBMISSION_MODES,
  user,
  type AiError,
  type AiStatus,
  type SuggestedBy,
  type UnreadFile,
} from '@/server/db/schema'
import { sendNotifications, type Notification } from '@/server/email/notify'
import { AssignmentPublishedEmail } from '@/server/email/templates/assignment-published'
import { GradesReleasedEmail } from '@/server/email/templates/grades-released'
import { emailSubject } from '@/server/email/templates/verify-email'
import { assertConfirmedFilesOwnedBy, type FileInfo } from '@/server/files/service'
import { runAfterResponse } from '@/server/lib/after-response'
import { queueWhatsApp } from '@/server/whatsapp/trigger'

import { safePushItems } from '@/server/push/build'
import { pushPayload } from '@/server/push/payload'
import { sendPush } from '@/server/push/send'
import {
  assignmentLinkBuilder,
  loadAssignmentDetail,
  loadAssignmentRow,
  loadAttachmentsByAssignment,
  loadLecturerAssignmentDetail,
  loadSubmissionFiles,
  localesOf,
  NO_SUGGESTION,
  toAssignmentDetail,
  type AssignmentDetail,
  type AssignmentRow,
  type LecturerAssignmentDetail,
} from './queries'
import { sanitizeRichText, type Block } from './rich-text'
import { FEEDBACK_MAX, isStaleQueued, isValidMark, MARKING_GUIDE_MAX } from './rules'

export type { AssignmentDetail, LecturerAssignmentDetail } from './queries'

export type AssignmentInput = {
  title: string
  instructions: unknown
  dueAt: Date
  maxMark: number
  weight: number
  submissionMode: 'files' | 'text' | 'both'
  latePolicy: 'accept' | 'close'
  attachmentIds: string[]
  /**
   * Lecturer-only notes on what a good answer contains (trimmed, blank = none, at most
   * MARKING_GUIDE_MAX characters). Omitted on an update keeps the current guide.
   */
  markingGuide?: string | null
}

export type AssignmentListItem = LecturerAssignmentDetail & {
  submittedCount: number
  lateCount: number
  gradedCount: number
  rosterSize: number
}

export type SubmissionRow = {
  studentId: string
  name: string
  matricule: string | null
  state: 'missing' | 'submitted' | 'late'
  submissionId: string | null
  submittedAt: Date | null
  mark: number | null
  graded: boolean
  /** The hand-in has typed text / how many files it has (both false/0 when missing). */
  hasText: boolean
  fileCount: number
  /** AI mark suggestion state: one waiting to be applied, a job running, or a job that failed. */
  ai: 'suggested' | 'queued' | 'failed' | null
}

export type LecturerSubmissionView = {
  assignment: LecturerAssignmentDetail
  student: { id: string; name: string; matricule: string | null }
  text: Block[] | null
  files: FileInfo[]
  submittedAt: Date
  isLate: boolean
  mark: number | null
  feedback: string | null
  /**
   * A suggested grade, never applied by itself: by the lecturer's own AI assistant (MCP) or by
   * Clasync's AI, with what Clasync's AI read (`transcript`) and the files it could not read.
   */
  suggestion: {
    mark: number
    feedback: string | null
    at: Date
    by: SuggestedBy
    transcript: string | null
    unread: UnreadFile[]
  } | null
  /** Clasync AI marking: offered here at all, and the state of a requested suggestion. */
  ai: { available: boolean; status: AiStatus | null; error: AiError | null }
}

/**
 * The AI job state as the lecturer sees it. A queued job that has run past STALE_QUEUED_MS is
 * presumed lost and reads as failed (`provider`), so it can be asked for again; a failed one with
 * no recorded error reads as `provider` too.
 */
function aiJobState(
  s: { aiStatus: AiStatus | null; aiStatusAt: Date | null; aiError: AiError | null },
  at: Date,
): { status: AiStatus | null; error: AiError | null } {
  if (s.aiStatus === 'queued') {
    return isStaleQueued(s.aiStatus, s.aiStatusAt, at) ? { status: 'failed', error: 'provider' } : { status: 'queued', error: null }
  }
  if (s.aiStatus === 'failed') return { status: 'failed', error: s.aiError ?? 'provider' }
  return { status: null, error: null }
}

/** Clasync AI suggestions are offered on published assignments, where the feature is on. */
const aiAvailableFor = (row: AssignmentRow) => row.status === 'published' && isAssignmentMarkingOn()

const TITLE_MIN = 2
const TITLE_MAX = 200
const MAX_MARK_RANGE = [1, 1000] as const
const WEIGHT_RANGE = [0.25, 100] as const

type SubmissionMode = AssignmentInput['submissionMode']
type LatePolicy = AssignmentInput['latePolicy']

function forbidden(): never {
  throw new AppError('FORBIDDEN', 'Only the lecturer of this course can do this')
}

function invalidFields(fields: string[], message = 'Invalid input'): never {
  throw new AppError('VALIDATION', message, { fields })
}

/** Finite, within [min, max], and at most two decimals (the numeric columns have scale 2). */
function isTwoDecimalNumber(value: unknown, min: number, max: number): value is number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) return false
  const cents = value * 100
  return Math.abs(cents - Math.round(cents)) < 1e-6
}

const toCents = (value: number) => Math.round(value * 100) / 100

function notDraft(): AppError {
  return new AppError('CONFLICT', 'This assignment is published: change it in Clasync', { reason: 'published' })
}

type CleanInput = {
  title: string
  instructions: Block[]
  dueAt: Date
  maxMark: number
  weight: number
  submissionMode: SubmissionMode
  latePolicy: LatePolicy
  attachmentIds: string[]
  /** `undefined` = not given (keep the current one on update). */
  markingGuide: string | null | undefined
}

/**
 * Checks every field and reports all invalid ones at once. `dueAt` must be in the future, except
 * that an update may keep the assignment's current due date (so a past assignment stays editable).
 */
function parseInput(input: AssignmentInput, current?: AssignmentRow): CleanInput {
  const raw = (input ?? {}) as Partial<Record<keyof AssignmentInput, unknown>>
  const bad: string[] = []

  const title = typeof raw.title === 'string' ? raw.title.trim() : ''
  if (title.length < TITLE_MIN || title.length > TITLE_MAX) bad.push('title')

  const instructions = sanitizeRichText(raw.instructions)
  if (!instructions) bad.push('instructions')

  const dueAt = raw.dueAt instanceof Date && !Number.isNaN(raw.dueAt.getTime()) ? raw.dueAt : null
  const keepsCurrentDue = !!dueAt && !!current && dueAt.getTime() === current.dueAt.getTime()
  if (!dueAt || (!keepsCurrentDue && dueAt.getTime() <= now().getTime())) bad.push('dueAt')

  if (!isTwoDecimalNumber(raw.maxMark, ...MAX_MARK_RANGE)) bad.push('maxMark')
  if (!isTwoDecimalNumber(raw.weight, ...WEIGHT_RANGE)) bad.push('weight')

  const submissionMode = raw.submissionMode as SubmissionMode
  if (!SUBMISSION_MODES.includes(submissionMode)) bad.push('submissionMode')
  const latePolicy = raw.latePolicy as LatePolicy
  if (!LATE_POLICIES.includes(latePolicy)) bad.push('latePolicy')

  let markingGuide: string | null | undefined
  if (raw.markingGuide === undefined) markingGuide = undefined
  else if (raw.markingGuide === null) markingGuide = null
  else if (typeof raw.markingGuide === 'string') {
    const guide = raw.markingGuide.trim()
    if (guide.length > MARKING_GUIDE_MAX) bad.push('markingGuide')
    markingGuide = guide === '' ? null : guide
  } else bad.push('markingGuide')

  if (bad.length > 0) invalidFields(bad)
  return {
    title,
    instructions: instructions!,
    dueAt: dueAt!,
    maxMark: toCents(raw.maxMark as number),
    weight: toCents(raw.weight as number),
    submissionMode,
    latePolicy,
    attachmentIds: raw.attachmentIds as string[],
    markingGuide,
  }
}

/** The one place attachment ids are checked: the lecturer's own confirmed uploads for this assignment. */
async function assertAttachable(db: Db, target: { ownerId: string; assignmentId: string }, fileIds: string[]) {
  await assertConfirmedFilesOwnedBy(db, fileIds, target.ownerId, 'assignment', target.assignmentId)
}

/** Owner-only lookup of an assignment. "No such assignment" and "not yours" are both FORBIDDEN. */
export async function requireOwnedAssignment(ctx: Ctx, assignmentId: string): Promise<{ row: AssignmentRow; course: CourseSummary }> {
  requireRole(ctx, 'lecturer')
  const row = await loadAssignmentRow(ctx.db, assignmentId)
  if (!row) forbidden()
  return { row, course: await requireCourseOwner(ctx, row.courseId) }
}

/** Owner-only lookup of a submission (through its assignment's course); nonexistent is FORBIDDEN too. */
export async function requireOwnedSubmission(ctx: Ctx, submissionId: string) {
  requireRole(ctx, 'lecturer')
  if (typeof submissionId !== 'string' || submissionId.length === 0) forbidden()
  const [found] = await ctx.db
    .select({ submission, assignment })
    .from(submission)
    .innerJoin(assignment, eq(assignment.id, submission.assignmentId))
    .where(eq(submission.id, submissionId))
  if (!found) forbidden()
  const course = await requireCourseOwner(ctx, found.assignment.courseId)
  return { sub: found.submission, row: found.assignment, course }
}

/** In the caller's transaction. The files are checked again there, which locks them against the daily clean-up. */
async function replaceAttachments(db: Db, target: { ownerId: string; assignmentId: string }, fileIds: string[]) {
  const { assignmentId } = target
  await assertAttachable(db, target, fileIds)
  await db.delete(assignmentAttachment).where(eq(assignmentAttachment.assignmentId, assignmentId))
  if (fileIds.length === 0) return
  await db
    .insert(assignmentAttachment)
    .values(fileIds.map((fileId, position) => ({ assignmentId, fileId, position })))
}

export async function createAssignment(
  ctx: Ctx,
  courseId: string,
  input: AssignmentInput,
): Promise<LecturerAssignmentDetail> {
  await requireCourseOwner(ctx, courseId)
  const data = parseInput(input)
  const id = crypto.randomUUID()
  await assertAttachable(ctx.db, { ownerId: ctx.user.id, assignmentId: id }, data.attachmentIds)

  const at = now()
  const row = await ctx.db.transaction(async (tx) => {
    const [created] = await tx
      .insert(assignment)
      .values({
        id,
        courseId,
        title: data.title,
        instructions: data.instructions,
        markingGuide: data.markingGuide ?? null,
        dueAt: data.dueAt,
        maxMark: data.maxMark,
        weight: data.weight,
        submissionMode: data.submissionMode,
        latePolicy: data.latePolicy,
        status: 'draft',
        createdBy: ctx.user.id,
        createdAt: at,
        updatedAt: at,
      })
      .returning()
    await replaceAttachments(tx, { ownerId: ctx.user.id, assignmentId: id }, data.attachmentIds)
    return created
  })
  return loadLecturerAssignmentDetail(ctx.db, row)
}

/**
 * Edits a draft or a published assignment. The submission mode can't change once anyone has
 * submitted (CONFLICT mode_locked), and the max mark can't drop below a mark already given.
 * The attachment list is replaced by `attachmentIds`. A new due date recomputes every
 * submission's `isLate`; a later one also clears the assignment's sent reminders (ruling B11).
 * With `draftOnly` (an AI assistant's edit), a published assignment is CONFLICT { reason: 'published' }.
 */
export async function updateAssignment(
  ctx: Ctx,
  assignmentId: string,
  input: AssignmentInput,
  opts: { draftOnly?: boolean } = {},
): Promise<LecturerAssignmentDetail> {
  const { row: current } = await requireOwnedAssignment(ctx, assignmentId)
  if (opts.draftOnly && current.status !== 'draft') throw notDraft()
  const data = parseInput(input, current)
  await assertAttachable(ctx.db, { ownerId: ctx.user.id, assignmentId }, data.attachmentIds)

  const row = await ctx.db.transaction(async (tx) => {
    // Lock the assignment so the checks below see the submissions as of this update.
    const [locked] = await tx.select().from(assignment).where(eq(assignment.id, assignmentId)).for('update')
    if (!locked) forbidden()
    // Checked again under the lock, so a publish racing this update wins.
    if (opts.draftOnly && locked.status !== 'draft') throw notDraft()

    if (data.submissionMode !== locked.submissionMode) {
      const [any] = await tx
        .select({ id: submission.id })
        .from(submission)
        .where(eq(submission.assignmentId, assignmentId))
        .limit(1)
      if (any) {
        throw new AppError('CONFLICT', 'The submission type is locked once a student has submitted', {
          reason: 'mode_locked',
        })
      }
    }
    if (data.maxMark < locked.maxMark) {
      const [top] = await tx
        .select({ mark: max(submission.mark) })
        .from(submission)
        .where(eq(submission.assignmentId, assignmentId))
      if (top?.mark != null && Number(top.mark) > data.maxMark) {
        invalidFields(['maxMark'], 'A mark already given is higher than this max mark')
      }
    }

    const [updated] = await tx
      .update(assignment)
      .set({
        title: data.title,
        instructions: data.instructions,
        // Not given: keep the current guide.
        ...(data.markingGuide !== undefined ? { markingGuide: data.markingGuide } : {}),
        dueAt: data.dueAt,
        maxMark: data.maxMark,
        weight: data.weight,
        submissionMode: data.submissionMode,
        latePolicy: data.latePolicy,
        updatedAt: now(),
      })
      .where(eq(assignment.id, assignmentId))
      .returning()
    await replaceAttachments(tx, { ownerId: ctx.user.id, assignmentId }, data.attachmentIds)

    // Ruling B11: a new due date decides again who handed in late, and an extension forgets the
    // reminders already sent so the new deadline gets its own reminder.
    if (data.dueAt.getTime() !== locked.dueAt.getTime()) {
      await tx
        .update(submission)
        .set({ isLate: gt(submission.submittedAt, data.dueAt) })
        .where(eq(submission.assignmentId, assignmentId))
      if (data.dueAt.getTime() > locked.dueAt.getTime()) {
        await tx.delete(assignmentReminder).where(eq(assignmentReminder.assignmentId, assignmentId))
      }
    }
    return updated
  })
  return loadLecturerAssignmentDetail(ctx.db, row)
}

/** One assignment of mine as the editor loads it (drafts included). Owner only. */
export async function getAssignmentForEdit(ctx: Ctx, assignmentId: string): Promise<LecturerAssignmentDetail> {
  const { row } = await requireOwnedAssignment(ctx, assignmentId)
  return loadLecturerAssignmentDetail(ctx.db, row)
}

export async function deleteDraftAssignment(ctx: Ctx, assignmentId: string): Promise<void> {
  const { row } = await requireOwnedAssignment(ctx, assignmentId)
  const published = () =>
    new AppError('CONFLICT', 'A published assignment cannot be deleted', { reason: 'published' })
  if (row.status !== 'draft') throw published()
  // Conditional, so a publish racing this delete wins and nothing is lost.
  const deleted = await ctx.db
    .delete(assignment)
    .where(and(eq(assignment.id, assignmentId), eq(assignment.status, 'draft')))
    .returning({ id: assignment.id })
  if (deleted.length === 0) throw published()
}

/**
 * Publishes a draft and, after the response, emails every current roster student in their own
 * language. Publishing an already published assignment returns it unchanged and emails nobody.
 * A draft whose due date has passed must get a new one first (VALIDATION dueAt).
 */
export async function publishAssignment(ctx: Ctx, assignmentId: string): Promise<AssignmentDetail> {
  const { row, course } = await requireOwnedAssignment(ctx, assignmentId)
  if (row.status === 'published') return loadAssignmentDetail(ctx.db, row)
  const at = now()
  if (row.dueAt.getTime() <= at.getTime()) invalidFields(['dueAt'], 'The due date has passed')

  const [updated] = await ctx.db
    .update(assignment)
    .set({ status: 'published', publishedAt: at, updatedAt: at })
    .where(and(eq(assignment.id, assignmentId), eq(assignment.status, 'draft')))
    .returning()
  if (!updated) {
    // Published (or deleted) concurrently: whoever published sends the emails.
    const fresh = await loadAssignmentRow(ctx.db, assignmentId)
    if (!fresh) forbidden()
    return loadAssignmentDetail(ctx.db, fresh)
  }

  // Everything the emails need is gathered now; the scheduled task only sends.
  const roster = await courseRosterQuery(ctx.db, { courseId: course.id })
  if (roster.length > 0) {
    const locales = await localesOf(ctx.db, roster.map((r) => r.studentId))
    const link = assignmentLinkBuilder('assignments')
    const url = link(updated.id)
    const items: Notification[] = roster.map((student) => {
      const locale = locales.get(student.studentId) ?? 'en'
      return {
        to: student.email,
        locale,
        subject: emailSubject('assignmentPublished', locale, { courseTitle: course.title, assignmentTitle: updated.title }),
        kind: 'assignmentPublished',
        react: createElement(AssignmentPublishedEmail, {
          locale,
          studentName: student.name,
          courseTitle: course.title,
          assignmentTitle: updated.title,
          dueAt: updated.dueAt,
          url,
          timeZone: config.timeZone,
        }),
      }
    })
    runAfterResponse(async () => {
      const pushItems = safePushItems('publishAssignment', () =>
        roster.map((student) => ({
          userId: student.studentId,
          payload: pushPayload('assignmentPublished', locales.get(student.studentId) ?? 'en', {
            courseTitle: course.title,
            assignmentTitle: updated.title,
            dueAt: updated.dueAt,
            url: '/assignments/' + encodeURIComponent(updated.id),
            tag: `assignment-${updated.id}`,
            courseId: course.id,
          }),
        })),
      )
      await Promise.all([sendNotifications(items), sendPush(pushItems)])
    })
    queueWhatsApp({ kind: 'assignmentPublished', assignmentId: updated.id })
  }
  return loadAssignmentDetail(ctx.db, updated)
}

/**
 * The course's assignments (drafts included) in due date order, each with counts over the
 * current roster: `submittedCount` on time, `lateCount` late (the two never overlap, so
 * missing = rosterSize - submittedCount - lateCount), `gradedCount` with a mark.
 */
export async function listCourseAssignments(ctx: Ctx, courseId: string): Promise<AssignmentListItem[]> {
  await requireCourseOwner(ctx, courseId)
  const rows = await ctx.db
    .select()
    .from(assignment)
    .where(eq(assignment.courseId, courseId))
    .orderBy(asc(assignment.dueAt), asc(assignment.createdAt), asc(assignment.id))
  if (rows.length === 0) return []

  const ids = rows.map((r) => r.id)
  const [attachments, roster, submissions] = await Promise.all([
    loadAttachmentsByAssignment(ctx.db, ids),
    courseRosterQuery(ctx.db, { courseId }),
    ctx.db
      .select({
        assignmentId: submission.assignmentId,
        studentId: submission.studentId,
        isLate: submission.isLate,
        mark: submission.mark,
      })
      .from(submission)
      .where(inArray(submission.assignmentId, ids)),
  ])
  const onRoster = new Set(roster.map((r) => r.studentId))
  const counts = new Map(ids.map((id) => [id, { submittedCount: 0, lateCount: 0, gradedCount: 0 }]))
  for (const s of submissions) {
    if (!onRoster.has(s.studentId)) continue
    const c = counts.get(s.assignmentId)!
    if (s.isLate) c.lateCount += 1
    else c.submittedCount += 1
    if (s.mark !== null) c.gradedCount += 1
  }
  return rows.map((r) => ({
    ...toAssignmentDetail(r, attachments.get(r.id) ?? []),
    markingGuide: r.markingGuide,
    ...counts.get(r.id)!,
    rosterSize: roster.length,
  }))
}

/** One row per current roster student, in roster order, with their submission state. */
export async function listSubmissions(
  ctx: Ctx,
  assignmentId: string,
): Promise<{ assignment: LecturerAssignmentDetail; rows: SubmissionRow[]; aiAvailable: boolean }> {
  const { row, course } = await requireOwnedAssignment(ctx, assignmentId)
  const [detail, roster, submissions] = await Promise.all([
    loadLecturerAssignmentDetail(ctx.db, row),
    courseRosterQuery(ctx.db, { courseId: course.id }),
    ctx.db
      .select({
        id: submission.id,
        studentId: submission.studentId,
        submittedAt: submission.submittedAt,
        isLate: submission.isLate,
        mark: submission.mark,
        hasText: sql<boolean>`${submission.text} is not null`,
        suggestedAt: submission.suggestedAt,
        aiStatus: submission.aiStatus,
        aiStatusAt: submission.aiStatusAt,
        aiError: submission.aiError,
      })
      .from(submission)
      .where(eq(submission.assignmentId, assignmentId)),
  ])
  const fileCounts =
    submissions.length === 0
      ? []
      : await ctx.db
          .select({ submissionId: submissionFile.submissionId, n: count() })
          .from(submissionFile)
          .where(inArray(submissionFile.submissionId, submissions.map((s) => s.id)))
          .groupBy(submissionFile.submissionId)
  const filesBySubmission = new Map(fileCounts.map((f) => [f.submissionId, f.n]))
  const byStudent = new Map(submissions.map((s) => [s.studentId, s]))
  const at = now()
  const rowAi = (s: (typeof submissions)[number]): SubmissionRow['ai'] => {
    const job = aiJobState(s, at)
    if (job.status) return job.status
    return s.suggestedAt !== null ? 'suggested' : null
  }
  const rows: SubmissionRow[] = roster.map((student) => {
    const s = byStudent.get(student.studentId)
    return {
      studentId: student.studentId,
      name: student.name,
      matricule: student.matricule,
      state: !s ? 'missing' : s.isLate ? 'late' : 'submitted',
      submissionId: s?.id ?? null,
      submittedAt: s?.submittedAt ?? null,
      mark: s?.mark ?? null,
      graded: s?.mark != null,
      hasText: s?.hasText ?? false,
      fileCount: s ? (filesBySubmission.get(s.id) ?? 0) : 0,
      ai: s ? rowAi(s) : null,
    }
  })
  return { assignment: detail, rows, aiAvailable: aiAvailableFor(row) }
}

/** The student's matricule for this course: from the roster, else their latest one in the course's class. */
async function matriculeFor(db: Db, course: CourseSummary, studentId: string): Promise<string | null> {
  const [onRoster] = await courseRosterQuery(db, { courseId: course.id, studentId })
  if (onRoster) return onRoster.matricule
  const [membership] = await db
    .select({ matricule: classStudent.matricule })
    .from(classStudent)
    .where(and(eq(classStudent.classId, course.classId), eq(classStudent.userId, studentId)))
    .orderBy(desc(classStudent.joinedAt))
    .limit(1)
  return membership?.matricule ?? null
}

export async function getSubmissionForLecturer(ctx: Ctx, submissionId: string): Promise<LecturerSubmissionView> {
  const { sub, row, course } = await requireOwnedSubmission(ctx, submissionId)
  const [detail, files, [student], matricule] = await Promise.all([
    loadLecturerAssignmentDetail(ctx.db, row),
    loadSubmissionFiles(ctx.db, sub.id),
    ctx.db.select({ id: user.id, name: user.name }).from(user).where(eq(user.id, sub.studentId)),
    matriculeFor(ctx.db, course, sub.studentId),
  ])
  return {
    assignment: detail,
    student: { id: sub.studentId, name: student?.name ?? '', matricule },
    // Sanitised when submitted.
    text: Array.isArray(sub.text) ? (sub.text as Block[]) : null,
    files,
    submittedAt: sub.submittedAt,
    isLate: sub.isLate,
    mark: sub.mark,
    feedback: sub.feedback,
    suggestion:
      sub.suggestedMark !== null && sub.suggestedAt !== null
        ? {
            mark: sub.suggestedMark,
            feedback: sub.suggestedFeedback,
            at: sub.suggestedAt,
            // Suggestions stored before suggested_by existed came from the assistant.
            by: sub.suggestedBy ?? 'assistant',
            transcript: sub.suggestedTranscript,
            unread: sub.suggestedUnread ?? [],
          }
        : null,
    ai: { available: aiAvailableFor(row), ...aiJobState(sub, now()) },
  }
}

/**
 * Sets the mark (a multiple of 0.25 within 0..maxMark) and the feedback (trimmed, blank = none,
 * at most 5,000 characters). Allowed after grades are released too: it is an edit, with no email.
 * `expectedSubmittedAt` is the `submittedAt` the lecturer's page showed: if the student has handed
 * in a new version since, nothing is saved (CONFLICT { reason: 'resubmitted' }), so a grade never
 * lands on work the lecturer has not seen.
 */
export async function gradeSubmission(
  ctx: Ctx,
  submissionId: string,
  input: { mark: number; feedback: string | null; expectedSubmittedAt: Date },
): Promise<void> {
  const { sub, row } = await requireOwnedSubmission(ctx, submissionId)
  const mark = input?.mark
  if (typeof mark !== 'number' || !isValidMark(mark, row.maxMark)) invalidFields(['mark'], 'Invalid mark')
  const raw = input?.feedback
  if (raw !== null && raw !== undefined && typeof raw !== 'string') invalidFields(['feedback'])
  const feedback = typeof raw === 'string' && raw.trim() !== '' ? raw.trim() : null
  if (feedback !== null && feedback.length > FEEDBACK_MAX) invalidFields(['feedback'], 'Feedback is too long')
  const expected = input?.expectedSubmittedAt
  if (!(expected instanceof Date) || Number.isNaN(expected.getTime())) invalidFields(['submittedAt'])

  // Conditional on the version, so a resubmission racing this grade is never graded unseen.
  const updated = await ctx.db
    .update(submission)
    // The lecturer's own grade replaces any assistant suggestion.
    .set({
      mark,
      feedback,
      gradedAt: now(),
      gradedBy: ctx.user.id,
      ...NO_SUGGESTION,
    })
    .where(and(eq(submission.id, sub.id), eq(submission.submittedAt, expected)))
    .returning({ id: submission.id })
  if (updated.length === 0) {
    throw new AppError('CONFLICT', 'The student handed in a new version', { reason: 'resubmitted' })
  }
}

/**
 * Stores a grade suggested by the lecturer's AI assistant (MCP): `suggested_mark`,
 * `suggested_feedback` and `suggested_at`, never `mark`, and nothing is released. Owner only. The
 * mark follows the grading rules (0..maxMark in 0.25 steps), the feedback too (trimmed, blank =
 * none, at most FEEDBACK_MAX characters). A submission that already has a mark is CONFLICT
 * { reason: 'graded' }, also when the lecturer grades it while this runs. With
 * `expectedSubmittedAt` (the version the assistant read), a newer hand-in is CONFLICT
 * { reason: 'resubmitted' }, so a suggestion never lands on work the assistant has not seen. A new
 * suggestion replaces the previous one.
 */
export async function suggestSubmissionMark(
  ctx: Ctx,
  submissionId: string,
  input: { mark: number; feedback: string | null; expectedSubmittedAt?: Date },
): Promise<{ mark: number; feedback: string | null; at: Date }> {
  const { sub, row } = await requireOwnedSubmission(ctx, submissionId)
  const mark = input?.mark
  if (typeof mark !== 'number' || !isValidMark(mark, row.maxMark)) invalidFields(['mark'], 'Invalid mark')
  const raw = input?.feedback
  if (raw !== null && raw !== undefined && typeof raw !== 'string') invalidFields(['feedback'])
  const feedback = typeof raw === 'string' && raw.trim() !== '' ? raw.trim() : null
  if (feedback !== null && feedback.length > FEEDBACK_MAX) invalidFields(['feedback'], 'Feedback is too long')
  const expected = input?.expectedSubmittedAt
  if (expected !== undefined && (!(expected instanceof Date) || Number.isNaN(expected.getTime()))) {
    invalidFields(['expectedSubmittedAt'])
  }
  const graded = () => new AppError('CONFLICT', 'This submission already has a grade', { reason: 'graded' })
  const resubmitted = () =>
    new AppError('CONFLICT', 'The student has resubmitted; read the submission again', { reason: 'resubmitted' })
  if (sub.mark !== null) throw graded()
  if (expected && sub.submittedAt.getTime() !== expected.getTime()) throw resubmitted()

  const at = now()
  // Conditional, so a grade saved (or a new version handed in) meanwhile is never shadowed.
  const updated = await ctx.db
    .update(submission)
    .set({
      ...NO_SUGGESTION,
      suggestedMark: mark,
      suggestedFeedback: feedback,
      suggestedAt: at,
      suggestedBy: 'assistant',
    })
    .where(
      and(eq(submission.id, sub.id), isNull(submission.mark), expected ? eq(submission.submittedAt, expected) : undefined),
    )
    .returning({ id: submission.id })
  if (updated.length === 0) {
    const [fresh] = await ctx.db.select({ mark: submission.mark }).from(submission).where(eq(submission.id, sub.id))
    throw fresh && fresh.mark === null ? resubmitted() : graded()
  }
  return { mark, feedback, at }
}

/**
 * Makes the marks visible to students. The first call sets `gradesReleasedAt` and, after the
 * response, emails each current roster student who has a mark; later calls change nothing and
 * email nobody. `released` is the number of roster students with a mark now.
 */
export async function releaseGrades(ctx: Ctx, assignmentId: string): Promise<{ released: number }> {
  const { row, course } = await requireOwnedAssignment(ctx, assignmentId)
  if (row.status !== 'published') {
    throw new AppError('CONFLICT', 'Only a published assignment has grades to release', { reason: 'not_published' })
  }
  let firstRelease = false
  if (!row.gradesReleasedAt) {
    const at = now()
    const updated = await ctx.db
      .update(assignment)
      .set({ gradesReleasedAt: at, updatedAt: at })
      .where(and(eq(assignment.id, assignmentId), isNull(assignment.gradesReleasedAt)))
      .returning({ id: assignment.id })
    firstRelease = updated.length > 0
  }

  // Read after the release, so a grade saved meanwhile is either emailed here or shown without one.
  const [roster, graded] = await Promise.all([
    courseRosterQuery(ctx.db, { courseId: course.id }),
    ctx.db
      .select({ studentId: submission.studentId })
      .from(submission)
      .where(and(eq(submission.assignmentId, assignmentId), isNotNull(submission.mark))),
  ])
  const hasMark = new Set(graded.map((g) => g.studentId))
  const recipients = roster.filter((r) => hasMark.has(r.studentId))

  if (firstRelease && recipients.length > 0) {
    const locales = await localesOf(ctx.db, recipients.map((r) => r.studentId))
    const url = assignmentLinkBuilder('assignments')(row.id)
    const items: Notification[] = recipients.map((student) => {
      const locale = locales.get(student.studentId) ?? 'en'
      return {
        to: student.email,
        locale,
        subject: emailSubject('gradesReleased', locale, { courseTitle: course.title, assignmentTitle: row.title }),
        kind: 'gradesReleased',
        react: createElement(GradesReleasedEmail, {
          locale,
          studentName: student.name,
          courseTitle: course.title,
          assignmentTitle: row.title,
          url,
        }),
      }
    })
    runAfterResponse(async () => {
      const pushItems = safePushItems('releaseGrades', () =>
        recipients.map((student) => ({
          userId: student.studentId,
          payload: pushPayload('gradesReleased', locales.get(student.studentId) ?? 'en', {
            courseTitle: course.title,
            assignmentTitle: row.title,
            url: '/assignments/' + encodeURIComponent(row.id),
            tag: `grades-${row.id}`,
            courseId: course.id,
          }),
        })),
      )
      await Promise.all([sendNotifications(items), sendPush(pushItems)])
    })
    queueWhatsApp({ kind: 'resultsReleased', source: 'assignment', id: row.id })
  }
  return { released: recipients.length }
}
