import { and, asc, eq, inArray } from 'drizzle-orm'
import { readAiConfig } from '@/server/ai/config'
import { aiCapReached, recordAiUsage } from '@/server/ai/usage'
import { prepareImage } from '@/server/assignments/ai/inputs'
import { now } from '@/server/core/clock'
import type { Ctx } from '@/server/core/context'
import { AppError } from '@/server/core/errors'
import { requireCourseOwner } from '@/server/courses/service'
import { courseTopic, file, resource, resourcePlacement } from '@/server/db/schema'
import { getStorage } from '@/server/files/storage'
import { hitRateLimit, type RateLimitRule } from '@/server/lib/rate-limit'
import {
  cleanGeneratedQuestions,
  cleanGeneratedTitle,
  GENERATE_COUNT_MAX,
  GENERATE_DOCUMENT_MAX_BYTES,
  GENERATE_IMAGE_MAX_BYTES,
  GENERATE_INSTRUCTIONS_MAX,
  GENERATE_NOTES_MAX,
  GENERATE_UPLOADS_MAX,
  type GenerateMix,
} from './ai/generate-rules'
import { getQuestionGenerator, type GenerationFile, type GenerationInput } from './ai/generator'
import { DEFAULT_QUESTION_MARK, QUESTION_MARK_MAX, TITLE_MAX, type QuestionInput } from './rules'

/** One lecturer, across all their courses, gets this many generations in a fixed 10-minute window. */
export const TEST_GENERATE_RATE_LIMIT: RateLimitRule = { max: 6, windowMs: 10 * 60_000 }

/** All files together, once prepared, stay under this. */
const MAX_TOTAL_BYTES = 15 * 1024 * 1024
const MAX_DOCUMENTS = 5
const MAX_IMAGES = 10
/** Typed notes beyond this many characters in all are cut. */
const MAX_TEXT_CHARS = 150_000

const PDF = 'application/pdf'
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
const IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp'])

export type UploadedFile = { name: string; mimeType: string; data: Uint8Array }

export type GenerateRequest = {
  source: { kind: 'notes'; resourceIds: string[] } | { kind: 'paper'; files: UploadedFile[] }
  count: number
  mix: GenerateMix
  /** The editor's default mark, so the model knows what a null mark means. */
  defaultMark: number
  instructions: string
}

export type GenerateResult = {
  title: string
  questions: QuestionInput[]
  /** Titles or names of material the AI could not read (unsupported type, too large, over the limits). */
  skipped: string[]
}

function invalid(field: string): never {
  throw new AppError('VALIDATION', 'Invalid input', { fields: [field] })
}

function conflict(reason: string, message: string, details: Record<string, unknown> = {}): never {
  throw new AppError('CONFLICT', message, { reason, ...details })
}

/** Checks the request's numbers and text; the source is checked as it is read. */
function checkRequest(req: GenerateRequest): void {
  if (!Number.isInteger(req.count) || req.count < 1 || req.count > GENERATE_COUNT_MAX) invalid('count')
  if (!['mcq', 'short', 'both'].includes(req.mix)) invalid('mix')
  if (typeof req.instructions !== 'string' || req.instructions.length > GENERATE_INSTRUCTIONS_MAX) invalid('instructions')
  if (typeof req.defaultMark !== 'number' || !(req.defaultMark > 0) || req.defaultMark > QUESTION_MARK_MAX) {
    req.defaultMark = DEFAULT_QUESTION_MARK
  }
  if (req.source.kind === 'notes') {
    const ids = req.source.resourceIds
    if (!Array.isArray(ids) || ids.length < 1 || ids.length > GENERATE_NOTES_MAX) invalid('notes')
    if (ids.some((id) => typeof id !== 'string' || id === '' || id.length > 100)) invalid('notes')
  } else {
    const files = req.source.files
    if (!Array.isArray(files) || files.length < 1 || files.length > GENERATE_UPLOADS_MAX) invalid('files')
  }
}

function startsWith(data: Uint8Array, bytes: number[]): boolean {
  return bytes.every((b, i) => data[i] === b)
}

/** What a file is, judged from its bytes (a declared type can be wrong): pdf, docx, image or null. */
function sniff(data: Uint8Array, mimeType: string): 'pdf' | 'docx' | 'image' | null {
  const mime = mimeType.trim().toLowerCase()
  if (startsWith(data, [0x25, 0x50, 0x44, 0x46])) return 'pdf' // %PDF
  if (mime === DOCX && startsWith(data, [0x50, 0x4b])) return 'docx' // a zip
  if (IMAGE_MIMES.has(mime) || mime.startsWith('image/')) return 'image'
  return null
}

/**
 * Prepares files for the model in the order given, under one byte budget and per-kind limits.
 * A file that is unreadable, of another type, too large or over a limit is reported in `skipped`.
 */
async function prepareFiles(
  files: { label: string; mimeType: string; sizeBytes: number; load: () => Promise<Uint8Array> }[],
): Promise<{ files: GenerationFile[]; skipped: string[] }> {
  const out: GenerationFile[] = []
  const skipped: string[] = []
  let budget = MAX_TOTAL_BYTES
  let documents = 0
  let images = 0
  for (const f of files) {
    try {
      const mime = f.mimeType.trim().toLowerCase()
      const isDocument = mime === PDF || mime === DOCX
      if (isDocument && (f.sizeBytes > GENERATE_DOCUMENT_MAX_BYTES || documents >= MAX_DOCUMENTS)) {
        skipped.push(f.label)
        continue
      }
      if (!isDocument && (f.sizeBytes > GENERATE_IMAGE_MAX_BYTES || images >= MAX_IMAGES)) {
        skipped.push(f.label)
        continue
      }
      const data = await f.load()
      const kind = sniff(data, mime)
      let prepared: { data: Uint8Array; mediaType: string }
      if (kind === 'pdf') prepared = { data, mediaType: PDF }
      else if (kind === 'docx') prepared = { data, mediaType: DOCX }
      else if (kind === 'image') prepared = await prepareImage(data)
      else {
        skipped.push(f.label)
        continue
      }
      if (prepared.data.byteLength > budget || (kind !== 'image' && prepared.data.byteLength > GENERATE_DOCUMENT_MAX_BYTES)) {
        skipped.push(f.label)
        continue
      }
      budget -= prepared.data.byteLength
      if (kind === 'image') images += 1
      else documents += 1
      out.push({ label: f.label, ...prepared })
    } catch {
      skipped.push(f.label)
    }
  }
  return { files: out, skipped }
}

async function readFromStorage(key: string): Promise<Uint8Array> {
  const stream = await getStorage().read(key)
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

/**
 * The picked notes of this course, in the order picked: typed notes as text, files (PDF, Word,
 * images) for the model to read. Links and anything not placed in this course are left out.
 */
async function loadNotes(
  ctx: Ctx,
  courseId: string,
  resourceIds: string[],
  read: (key: string) => Promise<Uint8Array>,
): Promise<{ texts: GenerationInput['texts']; files: GenerationFile[]; skipped: string[] }> {
  const rows = await ctx.db
    .select({
      id: resource.id,
      kind: resource.kind,
      title: resource.title,
      bodyText: resource.bodyText,
      mimeType: file.mimeType,
      sizeBytes: file.sizeBytes,
      storageKey: file.storageKey,
    })
    .from(resource)
    .innerJoin(resourcePlacement, and(eq(resourcePlacement.resourceId, resource.id), eq(resourcePlacement.courseId, courseId)))
    .leftJoin(file, eq(file.id, resource.fileId))
    .where(inArray(resource.id, [...new Set(resourceIds)]))
  const byId = new Map(rows.map((r) => [r.id, r]))
  const ordered = [...new Set(resourceIds)].flatMap((id) => (byId.has(id) ? [byId.get(id)!] : []))
  if (ordered.length === 0) invalid('notes')

  const texts: GenerationInput['texts'] = []
  const skipped: string[] = []
  const toRead: Parameters<typeof prepareFiles>[0] = []
  let chars = 0
  for (const r of ordered) {
    if (r.kind === 'note') {
      const text = (r.bodyText ?? '').trim()
      if (!text || chars >= MAX_TEXT_CHARS) {
        if (!text) continue
        skipped.push(r.title)
        continue
      }
      const kept = text.slice(0, MAX_TEXT_CHARS - chars)
      chars += kept.length
      texts.push({ title: r.title, text: kept })
    } else if (r.kind === 'file' && r.storageKey && r.mimeType && r.sizeBytes !== null) {
      const storageKey = r.storageKey
      toRead.push({ label: r.title, mimeType: r.mimeType, sizeBytes: r.sizeBytes, load: () => read(storageKey) })
    } else {
      skipped.push(r.title)
    }
  }
  const prepared = await prepareFiles(toRead)
  return { texts, files: prepared.files, skipped: [...skipped, ...prepared.skipped] }
}

/** Refuses before any provider call: AI off, the shared monthly cap, or this lecturer's burst limit. */
async function assertCanGenerate(ctx: Ctx, at: Date): Promise<void> {
  if (await aiCapReached(ctx.db, at, readAiConfig().monthlyCap)) {
    conflict('cap', 'The monthly limit for AI is reached')
  }
  const { limited, retryAfter } = await hitRateLimit(ctx.db, `ai:test-generate:${ctx.user.id}`, TEST_GENERATE_RATE_LIMIT, at)
  if (limited) conflict('rate_limited', 'Too many AI generation requests', { retryAfter })
}

/**
 * Drafts questions for a test of this course with the AI: from notes already in the course, or
 * from a question paper the lecturer uploads (PDF, Word or a photo), reshaped into the site's
 * question format. Nothing is saved: the questions go back to the editor, where the lecturer
 * reviews them and saves the test as usual. Uploaded files are read in memory, never stored.
 *
 * CONFLICT reasons: `off` (AI not available here), `cap`, `rate_limited`, `unreadable` (nothing in
 * the material could be read), `failed` (the provider failed) and `empty` (no usable question came back).
 */
export async function generateTestQuestions(
  ctx: Ctx,
  courseId: string,
  req: GenerateRequest,
  read: (key: string) => Promise<Uint8Array> = readFromStorage,
): Promise<GenerateResult> {
  const course = await requireCourseOwner(ctx, courseId)
  checkRequest(req)
  const generator = getQuestionGenerator()
  if (!generator) conflict('off', 'AI is not available')

  let texts: GenerationInput['texts'] = []
  let files: GenerationFile[] = []
  let skipped: string[] = []
  if (req.source.kind === 'notes') {
    ;({ texts, files, skipped } = await loadNotes(ctx, courseId, req.source.resourceIds, read))
  } else {
    const prepared = await prepareFiles(
      req.source.files.map((f) => ({
        label: f.name.slice(0, 200) || 'file',
        mimeType: f.mimeType,
        sizeBytes: f.data.byteLength,
        load: async () => f.data,
      })),
    )
    ;({ files, skipped } = prepared)
  }
  if (texts.length === 0 && files.length === 0) conflict('unreadable', 'Nothing in the material could be read', { skipped })

  await assertCanGenerate(ctx, now())

  const usage = {
    purpose: 'test_generation' as const,
    lecturerId: ctx.user.id,
    submissionId: null,
    model: readAiConfig().testModel,
    inputTokens: 0,
    outputTokens: 0,
  }
  let output: unknown
  try {
    const result = await generator({
      mode: req.source.kind,
      courseTitle: course.title,
      count: req.count,
      mix: req.source.kind === 'paper' ? 'both' : req.mix,
      defaultMark: req.defaultMark,
      instructions: req.instructions,
      locale: ctx.user.locale,
      texts,
      files,
    })
    output = result.output
    usage.inputTokens = result.usage.inputTokens
    usage.outputTokens = result.usage.outputTokens
  } catch (error) {
    await recordAiUsage(ctx.db, { ...usage, ok: false })
    console.error('[test-generate] provider failed', error instanceof Error ? error.message : 'unknown')
    conflict('failed', 'The AI could not draft questions')
  }
  await recordAiUsage(ctx.db, { ...usage, ok: true })

  const questions = cleanGeneratedQuestions(output, {
    count: req.count,
    mix: req.source.kind === 'paper' ? 'both' : req.mix,
  })
  if (questions.length === 0) conflict('empty', 'The AI drafted no usable question', { skipped })
  return { title: cleanGeneratedTitle(output, TITLE_MAX), questions, skipped }
}

export type GenerationSourceTopic = { id: string; title: string; items: { id: string; title: string; kind: 'note' | 'file' }[] }

/**
 * The course's notes the AI can read, by topic in the course's order (hidden topics included: a
 * lecturer may draft a test from material students can't see yet). Typed notes, PDFs, Word files
 * and images only. Course owner only.
 */
export async function listGenerationSources(ctx: Ctx, courseId: string): Promise<GenerationSourceTopic[]> {
  await requireCourseOwner(ctx, courseId)
  const rows = await ctx.db
    .select({
      topicId: courseTopic.id,
      topicTitle: courseTopic.title,
      id: resource.id,
      kind: resource.kind,
      title: resource.title,
      mimeType: file.mimeType,
    })
    .from(resourcePlacement)
    .innerJoin(courseTopic, eq(courseTopic.id, resourcePlacement.topicId))
    .innerJoin(resource, eq(resource.id, resourcePlacement.resourceId))
    .leftJoin(file, eq(file.id, resource.fileId))
    .where(eq(resourcePlacement.courseId, courseId))
    .orderBy(asc(courseTopic.position), asc(courseTopic.createdAt), asc(courseTopic.id), asc(resourcePlacement.position))
  const topics = new Map<string, GenerationSourceTopic>()
  for (const r of rows) {
    const mime = r.mimeType?.trim().toLowerCase() ?? ''
    const readable = r.kind === 'note' || (r.kind === 'file' && (mime === PDF || mime === DOCX || IMAGE_MIMES.has(mime)))
    if (!readable) continue
    let topic = topics.get(r.topicId)
    if (!topic) {
      topic = { id: r.topicId, title: r.topicTitle, items: [] }
      topics.set(r.topicId, topic)
    }
    topic.items.push({ id: r.id, title: r.title, kind: r.kind === 'note' ? 'note' : 'file' })
  }
  return [...topics.values()]
}
