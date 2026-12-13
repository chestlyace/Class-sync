import { ChevronRight, KeyRound, Plus } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { CopyButton } from '@/components/copy-button'
import { ErrorState } from '@/components/error-state'
import { PageHeader, Panel, SectionHeading } from '@/components/page-header'
import { buttonVariants } from '@/components/ui/button'
import { getSessionUser } from '@/server/auth/session'
import { listMyClasses, type ClassSummary } from '@/server/classes/service'
import { listLecturerCourses, listStudentCourses, type CourseSummary } from '@/server/courses/service'
import { groupDashboard } from '../dashboard/group'
import { loadPage } from '../load-page'

export async function generateMetadata() {
  const t = await getTranslations('courses')
  return { title: t('title') }
}

/** Every course I teach or take, by school and then class. One row per course. */
export default async function CoursesPage() {
  const user = await getSessionUser()
  if (!user) return null
  const t = await getTranslations('courses')
  const tDash = await getTranslations('dashboard')
  const isLecturer = user.role === 'lecturer'
  const data = await loadPage(async (ctx) => {
    const [classes, courses] = await Promise.all([
      listMyClasses(ctx),
      isLecturer ? listLecturerCourses(ctx) : listStudentCourses(ctx),
    ])
    return groupDashboard(classes, courses)
  })
  if (!data.ok) return <ErrorState code={data.code} />
  const { schools, otherCourses } = data.data

  return (
    <>
      <PageHeader
        title={t('title')}
        description={isLecturer ? t('index.lecturer') : t('index.student')}
        actions={
          isLecturer ? undefined : (
            <Link href="/join" className={buttonVariants({ variant: 'outline' })}>
              <KeyRound aria-hidden="true" data-icon="inline-start" />
              {tDash('joinClass')}
            </Link>
          )
        }
      />
      {schools.length === 0 && otherCourses.length === 0 && (
        <Panel className="flex flex-col items-start gap-2">
          <h2 className="text-lg font-semibold">{isLecturer ? tDash('lecturerEmptyTitle') : tDash('studentEmptyTitle')}</h2>
          <p className="text-muted-foreground">{isLecturer ? tDash('lecturerEmptyBody') : tDash('studentEmptyBody')}</p>
        </Panel>
      )}
      {schools.map((group) => (
        <section key={group.schoolId} aria-labelledby={`school-${group.schoolId}`} className="flex flex-col gap-7">
          <SectionHeading id={`school-${group.schoolId}`}>{group.schoolName}</SectionHeading>
          {group.classes.map(({ cls, courses }) => (
            <ClassCourses key={cls.id} cls={cls} courses={courses} isLecturer={isLecturer} />
          ))}
        </section>
      ))}
      {otherCourses.length > 0 && (
        <section aria-labelledby="other-courses" className="flex flex-col gap-3.5">
          <SectionHeading id="other-courses">{tDash('otherCourses')}</SectionHeading>
          <p className="text-sm text-muted-foreground">{tDash('otherCoursesHint')}</p>
          <Rows>
            {otherCourses.map((course) => (
              <CourseRow key={course.id} course={course} isLecturer={isLecturer} context={`${course.className} · ${course.schoolName}`} />
            ))}
          </Rows>
        </section>
      )}
    </>
  )
}

async function ClassCourses({ cls, courses, isLecturer }: { cls: ClassSummary; courses: CourseSummary[]; isLecturer: boolean }) {
  const t = await getTranslations('courses')
  const tDash = await getTranslations('dashboard')
  const classHref = `/classes/${encodeURIComponent(cls.id)}`
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h3 className="text-lg font-semibold">
            <Link href={classHref} className="outline-none hover:text-primary focus-visible:underline">
              {cls.name}
            </Link>
          </h3>
          <span className="font-mono text-xs tracking-[0.06em] text-muted-foreground uppercase">
            {tDash('classMeta', { year: cls.academicYear, count: cls.studentCount })}
          </span>
        </div>
        {cls.studentCode && (
          <CopyButton
            value={cls.studentCode}
            label={t('index.copyCode', { name: cls.name })}
            text={cls.studentCode}
            variant="outline"
          />
        )}
      </div>
      <Rows>
        {courses.map((course) => (
          <CourseRow key={course.id} course={course} isLecturer={isLecturer} />
        ))}
        {isLecturer && (
          <li>
            <Link
              href={`/courses/new?classId=${encodeURIComponent(cls.id)}`}
              className="flex min-h-13 items-center gap-3 px-4.5 font-medium text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:bg-muted"
            >
              <Plus aria-hidden="true" className="size-4" />
              {tDash('addCourse')}
            </Link>
          </li>
        )}
      </Rows>
      {!isLecturer && courses.length === 0 && <p className="text-sm text-muted-foreground">{tDash('noCourses')}</p>}
    </div>
  )
}

function Rows({ children }: { children: React.ReactNode }) {
  return <ul className="divide-y overflow-hidden rounded-[20px] border bg-background empty:hidden">{children}</ul>
}

async function CourseRow({ course, isLecturer, context }: { course: CourseSummary; isLecturer: boolean; context?: string }) {
  const tDash = await getTranslations('dashboard')
  const meta = [course.code, tDash('semester', { n: course.semester }), isLecturer ? null : tDash('taughtBy', { name: course.lecturerName }), context]
    .filter(Boolean)
    .join(' · ')
  return (
    <li>
      <Link
        href={`/courses/${encodeURIComponent(course.id)}`}
        className="group flex min-h-16 items-center gap-4 px-4.5 py-3.5 transition-colors outline-none hover:bg-muted focus-visible:bg-muted"
      >
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="font-semibold break-words">{course.title}</span>
          <span className="text-[13.5px] break-words text-muted-foreground">{meta}</span>
        </span>
        <ChevronRight
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground transition-[color,transform] duration-200 group-hover:translate-x-0.5 group-hover:text-foreground motion-reduce:transition-none"
        />
      </Link>
    </li>
  )
}
