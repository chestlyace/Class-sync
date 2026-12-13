import type { StudentAssignmentSummary } from '@/server/assignments/student'
import type { Ctx } from '@/server/core/context'
import { now } from '@/server/core/clock'
import type { CourseSummary } from '@/server/courses/service'
import { listMyAssignments } from '@/server/assignments/student'
import { listMyTests, type MyTestItem } from '@/server/tests/attempt'

/** A mark or test result a student got recently. */
export type NewResult = {
  kind: 'test' | 'assignment'
  id: string
  courseId: string
  courseTitle: string
  title: string
  score: number
  outOf: number
  at: Date
}

const WINDOW_MS = 14 * 24 * 60 * 60_000
const MAX = 5

/** Results from the last 14 days, newest first, at most 5. */
export function pickNewResults(
  tests: { courseId: string; courseTitle: string; items: MyTestItem[] }[],
  assignments: StudentAssignmentSummary[],
  at: Date,
): NewResult[] {
  const since = at.getTime() - WINDOW_MS
  const fromTests = tests.flatMap(({ courseId, courseTitle, items }) =>
    items.flatMap((t): NewResult[] =>
      t.result && t.resultAt && !t.practice
        ? [{ kind: 'test', id: t.testId, courseId, courseTitle, title: t.title, score: t.result.score, outOf: t.result.outOf, at: t.resultAt }]
        : [],
    ),
  )
  const fromAssignments = assignments.flatMap((a): NewResult[] =>
    a.mark !== null && a.releasedAt
      ? [{ kind: 'assignment', id: a.id, courseId: a.courseId, courseTitle: a.courseTitle, title: a.title, score: a.mark, outOf: a.maxMark, at: a.releasedAt }]
      : [],
  )
  return [...fromTests, ...fromAssignments]
    .filter((r) => r.at.getTime() >= since && r.at.getTime() <= at.getTime())
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, MAX)
}

/** The student's new results across their courses. */
export async function newResults(ctx: Ctx, courses: CourseSummary[]): Promise<NewResult[]> {
  const [tests, assignments] = await Promise.all([
    Promise.all(courses.map(async (c) => ({ courseId: c.id, courseTitle: c.title, items: await listMyTests(ctx, c.id) }))),
    listMyAssignments(ctx),
  ])
  return pickNewResults(tests, assignments, now())
}
