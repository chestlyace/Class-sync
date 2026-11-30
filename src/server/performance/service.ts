import type { Ctx } from '@/server/core/context'
import { AppError } from '@/server/core/errors'
import { requireRole } from '@/server/core/guards'
import { courseRosterQuery } from '@/server/courses/roster'
import { getCourse, requireCourseOwner } from '@/server/courses/service'
import { computeCa, isSlipping, keptTests, rankRows } from './compute'
import { loadCaInputs, type CaTestLine } from './inputs'
import type { CaSettings } from './rules'

export { getCaSettings } from './inputs'

export type StudentCa = {
  studentId: string
  name: string
  matricule: string | null
  result: ReturnType<typeof computeCa>
  attendanceRatio: number | null
  countedSessions: number
  missingWork: number
  slipping: boolean
  rank: number
}

/**
 * The lecturer's CA table: every student on the roster now, ranked (highest final first, ties
 * share a rank, then by name). A fixed number of queries whatever the class size.
 */
export async function getCourseCa(ctx: Ctx, courseId: string): Promise<{ settings: CaSettings; rows: StudentCa[] }> {
  await requireCourseOwner(ctx, courseId)
  const roster = await courseRosterQuery(ctx.db, { courseId })
  const { settings, students } = await loadCaInputs(ctx.db, courseId, roster)

  const unranked = roster.map(({ studentId, name, matricule }) => {
    const { input, attendanceRatio, countedSessions, missingWork } = students.get(studentId)!
    const result = computeCa(settings, input)
    const row: Omit<StudentCa, 'rank'> = {
      studentId,
      name,
      matricule,
      result,
      attendanceRatio,
      countedSessions,
      missingWork,
      slipping: isSlipping(result, attendanceRatio, countedSessions),
    }
    return { final: result.final, name, row }
  })
  return { settings, rows: rankRows(unranked).map(({ row, rank }) => ({ ...row, rank })) }
}

/** A test in my CA: its mark, and whether best N keeps it (always, without best N). */
export type MyCaTest = CaTestLine & { counted: boolean }

/**
 * A rostered student's own CA for the course (no rank, no slipping flag: those are the lecturer's),
 * with the tests that count in it: each one's mark and whether its CA's best N keeps it.
 */
export async function getMyCa(
  ctx: Ctx,
  courseId: string,
): Promise<{ settings: CaSettings; result: ReturnType<typeof computeCa>; missingWork: number; tests: MyCaTest[] }> {
  requireRole(ctx, 'student')
  await getCourse(ctx, courseId) // FORBIDDEN unless I am on the roster now
  // The whole roster: whether a part has started is decided for the class, not for me alone.
  const roster = await courseRosterQuery(ctx.db, { courseId })
  // Dropped from the roster since the check above.
  if (!roster.some((r) => r.studentId === ctx.user.id)) {
    throw new AppError('FORBIDDEN', 'You do not have access to this course')
  }

  const { settings, students } = await loadCaInputs(ctx.db, courseId, roster)
  const { input, missingWork, tests } = students.get(ctx.user.id)!
  return { settings, result: computeCa(settings, input), missingWork, tests: markKept(settings, input.tests, tests) }
}

/** Marks which tests best N keeps: per named CA with its own best N, else over all tests. */
function markKept(settings: CaSettings, inputs: { ratio: number; groupId?: string | null }[], tests: CaTestLine[]): MyCaTest[] {
  const counted = new Array<boolean>(tests.length).fill(false)
  const groups = settings.groups.filter((g) => g.id !== null)
  const sets =
    groups.length === 0
      ? [{ bestOf: settings.testsBestOf, indexes: inputs.map((_, i) => i) }]
      : groups.map((g) => ({
          bestOf: g.bestOf,
          indexes: inputs.flatMap((t, i) => (t.groupId === g.id ? [i] : [])),
        }))
  for (const { bestOf, indexes } of sets) {
    const kept = keptTests(
      indexes.map((i) => inputs[i]),
      bestOf,
    )
    indexes.forEach((i, k) => {
      if (kept.has(k)) counted[i] = true
    })
  }
  return tests.map((t, i) => ({ ...t, counted: counted[i] }))
}
