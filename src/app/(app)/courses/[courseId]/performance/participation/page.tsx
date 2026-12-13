import { getTranslations } from 'next-intl/server'
import { ErrorState } from '@/components/error-state'
import { getCourse, type CourseSummary } from '@/server/courses/service'
import { listParticipationToday } from '@/server/performance/participation'
import { loadPage } from '../../../../load-page'
import { ParticipationBoard, type BoardRow } from '../../../participation-board'
import { MarksViews, TabHeading } from '../../tab-heading'

type BoardView = { course: CourseSummary; target: number; points: number; rows: BoardRow[] }

export async function generateMetadata() {
  const t = await getTranslations('performance.lecturer.board')
  return { title: t('title') }
}

export default async function ParticipationPage({ params }: PageProps<'/courses/[courseId]/performance/participation'>) {
  const { courseId } = await params
  const t = await getTranslations('performance.lecturer.board')
  const view = await loadPage<BoardView>(async (ctx) => {
    const board = await listParticipationToday(ctx, courseId) // FORBIDDEN unless I teach this course
    return { course: await getCourse(ctx, courseId), ...board }
  })
  if (!view.ok) return <ErrorState code={view.code} />
  const { course, target, points, rows } = view.data

  return (
    <>
      <TabHeading title={t('title')} actions={<MarksViews courseId={course.id} current="participation" />} />
      <p className="text-sm text-muted-foreground">
        {points > 0 ? t('targetHint', { target }) : t('noPointsHint')}
      </p>
      <ParticipationBoard courseId={course.id} initial={rows} />
    </>
  )
}
