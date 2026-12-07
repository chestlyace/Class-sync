import { getCtx } from '@/server/auth/session'
import {
  GENERATE_IMAGE_MAX_BYTES,
  GENERATE_INSTRUCTIONS_MAX,
  GENERATE_UPLOADS_MAX,
  type GenerateMix,
} from '@/server/tests/ai/generate-rules'
import {
  generateTestQuestions,
  type GenerateRequest,
  type UploadedFile,
} from '@/server/tests/generate'
import { handleJson, invalid } from '../route-kit'

/** One provider call of up to ~100 s, plus reading the files. */
export const maxDuration = 120
export const dynamic = 'force-dynamic'

/** Every upload at its largest, plus the form fields. */
const MAX_BODY_BYTES = GENERATE_UPLOADS_MAX * GENERATE_IMAGE_MAX_BYTES + 64 * 1024

function field(form: FormData, name: string): string {
  const value = form.get(name)
  if (typeof value !== 'string') invalid(name)
  return value
}

function intField(form: FormData, name: string): number {
  const value = field(form, name).trim()
  if (!/^\d{1,4}$/.test(value)) invalid(name)
  return Number(value)
}

function markField(form: FormData, name: string): number {
  const value = form.get(name)
  if (typeof value !== 'string') return NaN
  return Number(value.trim().replace(',', '.'))
}

async function readForm(request: Request): Promise<{ courseId: string; req: GenerateRequest }> {
  const length = Number(request.headers.get('content-length') ?? '0')
  if (length > MAX_BODY_BYTES) invalid('body')
  let form: FormData
  try {
    form = await request.formData()
  } catch {
    invalid('body')
  }
  const courseId = field(form, 'courseId')
  if (courseId === '' || courseId.length > 100) invalid('courseId')
  const source = field(form, 'source')
  const mix = field(form, 'mix') as GenerateMix
  const instructions = field(form, 'instructions')
  if (instructions.length > GENERATE_INSTRUCTIONS_MAX) invalid('instructions')
  const base = { count: intField(form, 'count'), mix, defaultMark: markField(form, 'defaultMark'), instructions }

  if (source === 'notes') {
    const resourceIds = form.getAll('resourceId').filter((v): v is string => typeof v === 'string')
    return { courseId, req: { ...base, source: { kind: 'notes', resourceIds } } }
  }
  if (source === 'paper') {
    const entries = form.getAll('file')
    if (entries.length === 0 || entries.length > GENERATE_UPLOADS_MAX) invalid('files')
    const files: UploadedFile[] = []
    for (const entry of entries) {
      if (typeof entry === 'string') invalid('files')
      if (entry.size === 0 || entry.size > GENERATE_IMAGE_MAX_BYTES) invalid('files')
      files.push({ name: entry.name, mimeType: entry.type, data: new Uint8Array(await entry.arrayBuffer()) })
    }
    return { courseId, req: { ...base, source: { kind: 'paper', files } } }
  }
  invalid('source')
}

/**
 * Drafts test questions with the AI, from notes of the course or from uploaded question papers
 * (multipart form). Saves nothing: the editor shows the questions for review. A Route Handler, not
 * a Server Action: the call can take a minute, and it must not hold up the editor's other actions.
 */
export async function POST(request: Request) {
  return handleJson(request, 'test-generate', async () => {
    const ctx = await getCtx()
    const { courseId, req } = await readForm(request)
    return generateTestQuestions(ctx, courseId, req)
  })
}
