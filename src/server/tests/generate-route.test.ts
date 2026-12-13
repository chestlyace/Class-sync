import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import type { Ctx } from '@/server/core/context'
import { AppError } from '@/server/core/errors'
import type { Db } from '@/server/db'
import { createNote } from '@/server/notes/items'
import { doc, setupNotes } from '@/server/notes/test-support'
import { createTestDb } from '@/test/db'
import { fakeGenerator, setQuestionGeneratorForTests } from './ai/generator'

let current: Ctx | null = null
vi.mock('@/server/auth/session', () => ({
  getCtx: async () => {
    if (!current) throw new AppError('UNAUTHENTICATED', 'Not signed in')
    return current
  },
}))
vi.mock('@/server/push/send', () => ({
  sendPush: vi.fn(async () => ({ sent: 0, skipped: 0, failed: 0, removed: 0 })),
  queuePush: vi.fn(async () => {}),
}))

import { POST } from '@/app/api/tests/generate/route'

const APP = 'http://clasync.localhost:3000'

function post(form: FormData, origin: string | null = APP): Promise<Response> {
  const headers: Record<string, string> = { host: 'clasync.localhost:3000' }
  if (origin) headers.origin = origin
  return POST(new Request(`${APP}/api/tests/generate`, { method: 'POST', headers, body: form }))
}

function baseForm(courseId: string, source: string): FormData {
  const form = new FormData()
  form.set('courseId', courseId)
  form.set('source', source)
  form.set('count', '5')
  form.set('mix', 'both')
  form.set('defaultMark', '2,5')
  form.set('instructions', '')
  return form
}

let db: Db
let fx: Awaited<ReturnType<typeof setupNotes>>

beforeEach(async () => {
  db = await createTestDb()
  fx = await setupNotes(db)
  setQuestionGeneratorForTests(fakeGenerator)
})
afterEach(() => {
  current = null
  setQuestionGeneratorForTests(undefined)
})

describe('POST /api/tests/generate', () => {
  it('drafts questions from notes for the course owner', async () => {
    const note = await createNote(fx.lecturer, { courseId: fx.courseA, topicId: fx.topicA, title: 'N', body: doc('Cells divide by mitosis.') })
    current = fx.lecturer
    const form = baseForm(fx.courseA, 'notes')
    form.append('resourceId', note.id)
    const res = await post(form)
    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('no-store')
    const body = (await res.json()) as { ok: boolean; data: { questions: unknown[] } }
    expect(body.ok).toBe(true)
    expect(body.data.questions).toHaveLength(1)
  })

  it('reads uploaded files from the multipart body', async () => {
    current = fx.lecturer
    const form = baseForm(fx.courseA, 'paper')
    form.append('file', new File(['%PDF-1.7 paper'], 'paper.pdf', { type: 'application/pdf' }))
    const res = await post(form)
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ ok: true, data: { skipped: [] } })
  })

  it('refuses another site, a missing field, and a student', async () => {
    current = fx.lecturer
    expect((await post(baseForm(fx.courseA, 'paper'), 'https://evil.example')).status).toBe(403)
    expect((await post(baseForm(fx.courseA, 'paper'))).status).toBe(400)
    expect((await post(baseForm(fx.courseA, 'other'))).status).toBe(400)
    current = fx.alice
    const form = baseForm(fx.courseA, 'paper')
    form.append('file', new File(['%PDF-1.7'], 'p.pdf', { type: 'application/pdf' }))
    expect((await post(form)).status).toBe(403)
  })
})
