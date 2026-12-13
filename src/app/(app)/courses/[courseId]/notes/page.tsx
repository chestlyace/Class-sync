import { getTranslations } from 'next-intl/server'
import { ErrorState } from '@/components/error-state'
import { config } from '@/server/core/config'
import { getCourseNotes } from '@/server/notes/read'
import { loadPage } from '../../../load-page'
import { NewTopicDialog, NotesLecturer } from '../../notes-lecturer'
import { StudentNotes } from '../../notes-student'
import { TabHeading } from '../tab-heading'

export async function generateMetadata() {
  const t = await getTranslations('notes.lecturer')
  return { title: t('title') }
}

export default async function CourseNotesPage({
  params,
  searchParams,
}: PageProps<'/courses/[courseId]/notes'>) {
  const { courseId } = await params
  const { q } = await searchParams
  const t = await getTranslations('notes.lecturer')
  const view = await loadPage((ctx) =>
    getCourseNotes(ctx, courseId, { q: typeof q === 'string' ? q : undefined }),
  ) // FORBIDDEN unless I teach this course or I am on its roster
  if (!view.ok) return <ErrorState code={view.code} />
  const data = view.data
  if (data.role === 'student') return <StudentNotes data={data} q={typeof q === 'string' ? q : undefined} />

  return (
    <>
      <TabHeading title={t('title')} actions={<NewTopicDialog courseId={data.course.id} />} />
      <p className="-mt-5 max-w-prose text-sm text-muted-foreground">{t('description')}</p>
      <NotesLecturer
        courseId={data.course.id}
        topics={data.topics}
        otherCourses={data.otherCourses}
        timeZone={config.timeZone}
      />
    </>
  )
}
