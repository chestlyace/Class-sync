import { RotateCcw, UserMinus } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import { ErrorState } from '@/components/error-state'
import { Panel, SectionHeading } from '@/components/page-header'
import { Badge } from '@/components/ui/badge'
import { getClassRoster, type RosterEntry } from '@/server/classes/service'
import { getCourse, getCourseRoster } from '@/server/courses/service'
import { loadPage } from '../../../load-page'
import { IncludeSearch } from '../../include-search'
import { RosterButton } from '../../roster-button'
import { RosterFilter } from './roster-filter'

type CourseRosterEntry = RosterEntry & { source: 'class' | 'included' }

export async function generateMetadata() {
  const t = await getTranslations('courses.frame.tabs')
  return { title: t('students') }
}

/** Who takes the course: the class's students minus exclusions, plus students included from elsewhere. */
export default async function CourseStudentsPage({ params }: PageProps<'/courses/[courseId]/students'>) {
  const { courseId } = await params
  const view = await loadPage(async (ctx) => {
    const course = await getCourse(ctx, courseId)
    const [roster, classRoster] = await Promise.all([getCourseRoster(ctx, courseId), getClassRoster(ctx, course.classId)])
    const onRoster = new Set(roster.map((s) => s.studentId))
    // In the class but not on the roster: excluded from this course.
    const excluded = classRoster.filter((s) => !onRoster.has(s.studentId))
    return { roster, excluded, classHasStudents: classRoster.length > 0 }
  })
  if (!view.ok) return <ErrorState code={view.code} />
  return <LecturerRoster courseId={courseId} {...view.data} />
}

function StudentRow({
  student,
  children,
  as: Tag = 'li',
}: {
  student: RosterEntry
  children: React.ReactNode
  as?: 'li' | 'div'
}) {
  return (
    <Tag className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-5">
      <div className="flex min-w-0 flex-[1_1_12rem] flex-col">
        <span className="truncate font-medium">{student.name}</span>
        <span className="truncate text-sm text-muted-foreground">{student.email}</span>
      </div>
      <span className="font-mono text-sm tracking-[0.04em]">{student.matricule ?? '—'}</span>
      <div className="flex items-center gap-2">{children}</div>
    </Tag>
  )
}

async function LecturerRoster({
  courseId,
  roster,
  excluded,
  classHasStudents,
}: {
  courseId: string
  roster: CourseRosterEntry[]
  excluded: RosterEntry[]
  classHasStudents: boolean
}) {
  const t = await getTranslations('courses.page')
  return (
    <>
      <section aria-labelledby="course-roster" data-tour="course-roster" className="flex flex-col gap-4">
        <SectionHeading id="course-roster">
          {t('roster')} · {t('rosterCount', { count: roster.length })}
        </SectionHeading>
        {roster.length === 0 ? (
          <p className="text-muted-foreground">{t('rosterEmpty')}</p>
        ) : (
          <RosterFilter
            label={t('searchLabel')}
            placeholder={t('searchPlaceholder')}
            empty={t('searchEmpty')}
            rows={roster.map((student) => ({
              key: student.studentId,
              search: [student.name, student.email, student.matricule ?? ''].join(' '),
              node: (
                <StudentRow as="div" student={student}>
                  <Badge variant={student.source === 'class' ? 'secondary' : 'outline'}>
                    {student.source === 'class' ? t('fromClass') : t('included')}
                  </Badge>
                  {student.source === 'class' ? (
                    <RosterButton
                      courseId={courseId}
                      studentId={student.studentId}
                      kind="exclude"
                      label={t('exclude')}
                      ariaLabel={t('excludeLabel', { name: student.name })}
                      icon={<UserMinus aria-hidden="true" data-icon="inline-start" />}
                    />
                  ) : (
                    <RosterButton
                      courseId={courseId}
                      studentId={student.studentId}
                      kind="clear"
                      label={t('removeInclude')}
                      ariaLabel={t('removeIncludeLabel', { name: student.name })}
                      icon={<UserMinus aria-hidden="true" data-icon="inline-start" />}
                    />
                  )}
                </StudentRow>
              ),
            }))}
          />
        )}
      </section>

      {excluded.length > 0 && (
        <section aria-labelledby="course-excluded" className="flex flex-col gap-4">
          <SectionHeading id="course-excluded">{t('excludedTitle')}</SectionHeading>
          <p className="text-sm text-muted-foreground">{t('excludedHint')}</p>
          <ul className="flex flex-col divide-y rounded-3xl border">
            {excluded.map((student) => (
              <StudentRow key={student.studentId} student={student}>
                <RosterButton
                  courseId={courseId}
                  studentId={student.studentId}
                  kind="clear"
                  label={t('restore')}
                  ariaLabel={t('restoreLabel', { name: student.name })}
                  icon={<RotateCcw aria-hidden="true" data-icon="inline-start" />}
                />
              </StudentRow>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="course-include" className="flex flex-col gap-4">
        <SectionHeading id="course-include">{t('includeTitle')}</SectionHeading>
        {classHasStudents ? (
          <>
            <p className="text-sm text-muted-foreground">{t('includeHint')}</p>
            <Panel>
              <IncludeSearch courseId={courseId} />
            </Panel>
          </>
        ) : (
          // The search stays closed while the class is empty (the service returns nothing).
          <p className="text-sm text-muted-foreground">{t('includeNeedsClass')}</p>
        )}
      </section>
    </>
  )
}
