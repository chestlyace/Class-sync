import { ErrorState } from '@/components/error-state'
import { isCourseDelegate } from '@/server/classes/delegates'
import { getCourse, getCourseRoster } from '@/server/courses/service'
import { loadPage } from '../../load-page'
import { CourseFrame } from './course-frame'

/** Every course page sits in the same frame: breadcrumb, course header and the course's tabs. */
export default async function CourseLayout({ params, children }: LayoutProps<'/courses/[courseId]'>) {
  const { courseId } = await params
  const frame = await loadPage(async (ctx) => {
    const course = await getCourse(ctx, courseId) // FORBIDDEN unless owner or rostered student
    if (ctx.user.role !== 'lecturer') {
      return { course, lecturer: false, delegate: await isCourseDelegate(ctx.db, ctx.user.id, courseId), students: null }
    }
    return { course, lecturer: true, delegate: false, students: (await getCourseRoster(ctx, courseId)).length }
  })
  if (!frame.ok) return <ErrorState code={frame.code} />
  const { course, ...rest } = frame.data

  return (
    <CourseFrame
      course={{ id: course.id, title: course.title, code: course.code, semester: course.semester, classId: course.classId, className: course.className, lecturerName: course.lecturerName }}
      {...rest}
    >
      {children}
    </CourseFrame>
  )
}
