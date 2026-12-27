import { eq } from 'drizzle-orm'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { submitAssignment } from '@/server/assignments/student'
import { updateAssignment } from '@/server/assignments/lecturer'
import { createClass, joinClassAsStudent } from '@/server/classes/service'
import type { Ctx } from '@/server/core/context'
import { createCourse } from '@/server/courses/service'
import type { Db } from '@/server/db'
import { assignment, assignmentAttachment, file, resource, submissionFile } from '@/server/db/schema'
import { setAfterResponseForTests } from '@/server/lib/after-response'
import { createSchool } from '@/server/schools/service'
import { createTestDb } from '@/test/db'
import { ctxFor, makeUser } from '@/test/factories'
import { pruneUnusedFiles, removeUnusedFiles } from './cleanup'

const storage = vi.hoisted(() => ({ removed: [] as string[], failing: new Set<string>() }))
vi.mock('./storage', () => ({
  getStorage: () => ({
    remove: async (key: string) => {
      if (storage.failing.has(key)) throw new Error('storage down')
      storage.removed.push(key)
    },
  }),
}))

const HOUR = 3_600_000
const at = new Date()
const hoursAgo = (h: number) => new Date(at.getTime() - h * HOUR)

describe('clean-up of unused files', () => {
  let db: Db
  let lecturer: Ctx
  let student: Ctx
  let asgId: string

  beforeAll(async () => {
    db = await createTestDb()
    setAfterResponseForTests(() => {})
    lecturer = ctxFor(db, await makeUser(db, { role: 'lecturer' }))
    student = ctxFor(db, await makeUser(db, { role: 'student' }))
    const sch = await createSchool(lecturer, { name: 'University of Buea', town: 'Buea' })
    const cls = await createClass(lecturer, { schoolId: sch.id, name: 'CS L3', academicYear: '2026/27' })
    await joinClassAsStudent(student, cls.studentCode!, 'UB1')
    const algo = await createCourse(lecturer, { classId: cls.id, title: 'Algorithms', semester: 1 })
    const [row] = await db
      .insert(assignment)
      .values({
        courseId: algo.id,
        title: 'Sorting lab',
        dueAt: new Date(at.getTime() + 48 * HOUR),
        maxMark: 20,
        submissionMode: 'files',
        status: 'published',
        publishedAt: at,
        createdBy: lecturer.user.id,
      })
      .returning()
    asgId = row.id
    return () => setAfterResponseForTests(null)
  })
  beforeEach(() => {
    storage.removed.length = 0
    storage.failing.clear()
  })
  afterEach(async () => {
    vi.restoreAllMocks()
    await db.delete(resource)
    await db.delete(file)
  })

  async function addFile(purpose: 'assignment' | 'submission' | 'resource', createdAt: Date, confirmed = true) {
    const id = crypto.randomUUID()
    const owner = purpose === 'submission' ? student : lecturer
    const prefix = { assignment: `assignments/${asgId}`, submission: `submissions/${asgId}/${student.user.id}`, resource: `resources/${lecturer.user.id}` }
    const storageKey = `${prefix[purpose]}/${id}-doc.pdf`
    await db.insert(file).values({
      id,
      ownerId: owner.user.id,
      purpose,
      storageKey,
      name: 'doc.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 100,
      createdAt,
      confirmedAt: confirmed ? createdAt : null,
    })
    return { id, storageKey }
  }
  const exists = async (id: string) => (await db.select().from(file).where(eq(file.id, id))).length === 1
  const submit = (...ids: string[]) => submitAssignment(student, asgId, { text: null, fileIds: ids })

  it('removes the file a new hand-in replaced and keeps the current one', async () => {
    const old = await addFile('submission', hoursAgo(30))
    const current = await addFile('submission', hoursAgo(25))
    await submit(old.id)
    await submit(current.id)
    expect(await pruneUnusedFiles(db, at)).toBe(1)
    expect(storage.removed).toEqual([old.storageKey])
    expect(await exists(old.id)).toBe(false)
    expect(await exists(current.id)).toBe(true)
  })

  it('removes the attachment a lecturer replaced', async () => {
    const old = await addFile('assignment', hoursAgo(30))
    const current = await addFile('assignment', hoursAgo(25))
    const edit = (attachmentIds: string[]) =>
      updateAssignment(lecturer, asgId, {
        title: 'Sorting lab',
        instructions: [],
        dueAt: new Date(at.getTime() + 48 * HOUR),
        maxMark: 20,
        weight: 1,
        submissionMode: 'files',
        latePolicy: 'accept',
        attachmentIds,
      })
    await edit([old.id])
    await edit([current.id])
    expect(await pruneUnusedFiles(db, at)).toBe(1)
    expect(storage.removed).toEqual([old.storageKey])
    expect(await exists(current.id)).toBe(true)
  })

  it('removes never-used uploads, confirmed or not, once they are 24 hours old', async () => {
    const confirmed = await addFile('resource', hoursAgo(25))
    const unfinished = await addFile('submission', hoursAgo(25), false)
    const recent = await addFile('submission', hoursAgo(23))
    expect(await pruneUnusedFiles(db, at)).toBe(2)
    expect(storage.removed.sort()).toEqual([confirmed.storageKey, unfinished.storageKey].sort())
    expect(await exists(recent.id)).toBe(true)
  })

  it('keeps a file used by a note', async () => {
    const used = await addFile('resource', hoursAgo(100))
    await db.insert(resource).values({ ownerId: lecturer.user.id, kind: 'file', title: 'Slides', fileId: used.id })
    expect(await pruneUnusedFiles(db, at)).toBe(0)
    expect(storage.removed).toEqual([])
  })

  it('keeps a file attached after the clean-up picked it', async () => {
    const f = await addFile('submission', hoursAgo(30))
    // The hand-in commits between the query that picks unused files and the transaction that removes them.
    const real = db.transaction.bind(db)
    const spy = vi.spyOn(db, 'transaction').mockImplementationOnce((async (...args: Parameters<Db['transaction']>) => {
      await submit(f.id)
      return real(...args)
    }) as Db['transaction'])
    expect(await pruneUnusedFiles(db, at)).toBe(0)
    expect(spy).toHaveBeenCalled()
    expect(storage.removed).toEqual([])
    expect(await db.select().from(submissionFile).where(eq(submissionFile.fileId, f.id))).toHaveLength(1)
  })

  it('refuses to hand in a file removed after the first check, and links nothing', async () => {
    const f = await addFile('submission', hoursAgo(30))
    const real = db.transaction.bind(db)
    vi.spyOn(db, 'transaction').mockImplementationOnce((async (...args: Parameters<Db['transaction']>) => {
      expect(await pruneUnusedFiles(db, at)).toBe(1)
      return real(...args)
    }) as Db['transaction'])
    await expect(submit(f.id)).rejects.toMatchObject({ code: 'VALIDATION', details: { reason: 'files' } })
    expect(await db.select().from(submissionFile).where(eq(submissionFile.fileId, f.id))).toHaveLength(0)
  })

  it('works in batches past a file whose object cannot be removed, which it tries again next time', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const files = []
    for (let i = 0; i < 45; i++) files.push(await addFile('submission', hoursAgo(30)))
    storage.failing.add(files[7]!.storageKey)
    expect(await pruneUnusedFiles(db, at)).toBe(44)
    expect(await exists(files[7]!.id)).toBe(true)
    storage.failing.clear()
    expect(await pruneUnusedFiles(db, at)).toBe(1)
    expect(await db.select().from(file)).toHaveLength(0)
  })

  it('stops at the limit of a run', async () => {
    for (let i = 0; i < 5; i++) await addFile('submission', hoursAgo(30))
    expect(await pruneUnusedFiles(db, at, { limit: 3 })).toBe(3)
    expect(await db.select().from(file)).toHaveLength(2)
  })

  it('removes given files whatever their age, only where unused', async () => {
    const free = await addFile('assignment', at)
    const used = await addFile('assignment', at)
    await db.insert(assignmentAttachment).values({ assignmentId: asgId, fileId: used.id, position: 0 })
    expect(await removeUnusedFiles(db, [free.id, used.id])).toBe(1)
    expect(storage.removed).toEqual([free.storageKey])
  })
})
