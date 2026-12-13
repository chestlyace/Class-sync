import { listCourseAssignments } from '@/server/assignments/lecturer'
import type { Ctx } from '@/server/core/context'
import type { CourseSummary } from '@/server/courses/service'
import { needsAnswer } from '@/server/schedule/views'
import { listCourseTests } from '@/server/tests/authoring'

export type NeedsItem =
  | { kind: 'mark'; courseId: string; courseTitle: string; assignmentId: string; title: string; count: number }
  | { kind: 'release'; courseId: string; courseTitle: string; testId: string; title: string; joined: number }
  | { kind: 'answer'; courseId: string; courseTitle: string; sittingKey: string; startsAt: Date; endsAt: Date }

/**
 * What waits on the lecturer in these courses: hand-ins without a mark, tests that ended without
 * released results, and timetabled classes not yet answered as taught or missed.
 */
export async function needsYou(ctx: Ctx, courses: CourseSummary[]): Promise<NeedsItem[]> {
  if (courses.length === 0) return []
  const ids = new Set(courses.map((c) => c.id))
  const [perCourse, answers] = await Promise.all([
    Promise.all(
      courses.map(async (c) => {
        const [assignments, tests] = await Promise.all([listCourseAssignments(ctx, c.id), listCourseTests(ctx, c.id)])
        const mark: NeedsItem[] = assignments.flatMap((a) => {
          const count = a.submittedCount + a.lateCount - a.gradedCount
          return count > 0
            ? [{ kind: 'mark' as const, courseId: c.id, courseTitle: c.title, assignmentId: a.id, title: a.title, count }]
            : []
        })
        const release: NeedsItem[] = tests
          // MCQ-only tests release themselves once answers are final.
          .filter((t) => t.state === 'ended' && t.hasShort)
          .map((t) => ({
            kind: 'release' as const,
            courseId: c.id,
            courseTitle: c.title,
            testId: t.id,
            title: t.title,
            joined: t.joined,
          }))
        return [...mark, ...release]
      }),
    ),
    needsAnswer(ctx),
  ])
  const answer: NeedsItem[] = answers
    .filter(({ sitting }) => ids.has(sitting.courseId))
    .map(({ sitting, courseTitle }) => ({
      kind: 'answer' as const,
      courseId: sitting.courseId,
      courseTitle,
      sittingKey: sitting.key,
      startsAt: sitting.startsAt,
      endsAt: sitting.endsAt,
    }))
  return [...perCourse.flat(), ...answer]
}
