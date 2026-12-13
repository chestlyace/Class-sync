import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import type { Db } from '@/server/db'
import { assignment, courseTest, submission } from '@/server/db/schema'
import { getCourse } from '@/server/courses/service'
import { createTestDb } from '@/test/db'
import { at, clearMarkingData, insertStartedTest, setClock, setupCourse } from '@/test/marking-fixture'
import { needsYou } from './needs'

describe('needsYou', () => {
  let db: Db
  beforeAll(async () => {
    db = await createTestDb()
  })
  afterEach(async () => {
    await db.delete(submission)
    await db.delete(assignment)
    await clearMarkingData(db)
  })

  it('lists hand-ins without a mark and ended tests with unreleased results', async () => {
    const { lecturer, bio, alice, bob, carol } = await setupCourse(db)
    const [essay] = await db
      .insert(assignment)
      .values({
        courseId: bio.id,
        title: 'Essay',
        dueAt: at(0),
        maxMark: 10,
        submissionMode: 'text',
        status: 'published',
        publishedAt: at(-60),
        createdBy: lecturer.user.id,
      })
      .returning()
    await db.insert(submission).values([
      { assignmentId: essay.id, studentId: alice.user.id, submittedAt: at(-5), mark: 7 },
      { assignmentId: essay.id, studentId: bob.user.id, submittedAt: at(-5) },
      { assignmentId: essay.id, studentId: carol.user.id, submittedAt: at(5), isLate: true },
    ])
    const { test } = await insertStartedTest(db, lecturer, bio.id)
    await insertStartedTest(db, lecturer, bio.id, { mcqOnly: true })
    setClock(at(60))

    const items = await needsYou(lecturer, [await getCourse(lecturer, bio.id)])

    expect(items).toEqual([
      expect.objectContaining({ kind: 'mark', assignmentId: essay.id, title: 'Essay', count: 2 }),
      expect.objectContaining({ kind: 'release', testId: test.id }),
    ])
  })

  it('drops a test once its results are released', async () => {
    const { lecturer, bio } = await setupCourse(db)
    const { test } = await insertStartedTest(db, lecturer, bio.id)
    await db.update(courseTest).set({ resultsReleasedAt: at(40) })
    setClock(at(60))

    expect(await needsYou(lecturer, [await getCourse(lecturer, bio.id)])).not.toContainEqual(
      expect.objectContaining({ testId: test.id }),
    )
  })
})
