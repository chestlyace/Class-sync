'use server'

import { toActionResult, type ActionResult } from '@/lib/action-result'
import { getCtx } from '@/server/auth/session'
import { listLecturerCourses, listStudentCourses } from '@/server/courses/service'

export type SearchCourse = { id: string; title: string; code: string | null; className: string }

/** My courses for the search box, fetched when it first opens rather than on every page. */
export async function searchCoursesAction(): Promise<ActionResult<SearchCourse[]>> {
  return toActionResult(async () => {
    const ctx = await getCtx()
    const courses = ctx.user.role === 'lecturer' ? await listLecturerCourses(ctx) : await listStudentCourses(ctx)
    return courses.map(({ id, title, code, className }) => ({ id, title, code, className }))
  })
}
