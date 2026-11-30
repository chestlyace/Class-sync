import { ArrowLeft } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ErrorState } from '@/components/error-state'
import { PageHeader } from '@/components/page-header'
import { buttonVariants } from '@/components/ui/button'
import { AppError } from '@/server/core/errors'
import { getStudentPaper } from '@/server/tests/review'
import { ReviewQuestions, ReviewTotal } from '@/app/(test)/t/[code]/review/review-questions'
import { loadPage } from '../../../../../../load-page'

export async function generateMetadata() {
  const t = await getTranslations('tests.lecturer.paper')
  return { title: t('metaTitle') }
}

/**
 * One student's answers to a test, for its lecturer: each question with what they picked or wrote,
 * the correct answer, the mark and the comment. Before results are out → back to the results.
 */
export default async function StudentPaperPage({
  params,
}: PageProps<'/courses/[courseId]/tests/[testId]/results/[studentId]'>) {
  const { courseId, testId, studentId } = await params
  const resultsHref = `/courses/${encodeURIComponent(courseId)}/tests/${encodeURIComponent(testId)}/results`
  const paper = await loadPage(async (ctx) => {
    const found = await getStudentPaper(ctx, testId, studentId) // mine only
    if (found.courseId !== courseId) throw new AppError('NOT_FOUND', 'Test not in this course')
    return found
  })
  if (!paper.ok) {
    if (paper.code === 'CONFLICT') redirect(resultsHref)
    return <ErrorState code={paper.code} />
  }
  const data = paper.data
  const t = await getTranslations('tests.lecturer.paper')

  return (
    <>
      <PageHeader
        eyebrow={`${data.title} · ${data.courseTitle}`}
        title={data.name}
        description={data.matricule ?? undefined}
        actions={
          <Link href={resultsHref} className={buttonVariants({ variant: 'outline' })}>
            <ArrowLeft aria-hidden="true" data-icon="inline-start" />
            {t('back')}
          </Link>
        }
      />
      <ReviewTotal
        label={t('total')}
        score={data.score}
        outOf={data.outOf}
        pending={data.pending}
        note={data.joined ? null : t('notJoined', { name: data.name })}
      />
      <ReviewQuestions questions={data.questions} viewer="lecturer" />
    </>
  )
}
