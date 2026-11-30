import { RotateCcw } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ErrorState } from '@/components/error-state'
import { PageHeader } from '@/components/page-header'
import { buttonVariants } from '@/components/ui/button'
import { getTestReview } from '@/server/tests/review'
import { loadPage } from '@/app/(app)/load-page'
import { resolveStudentTest } from '../student-test'
import { ReviewQuestions, ReviewTotal } from './review-questions'

export async function generateMetadata() {
  const t = await getTranslations('tests.review')
  return { title: t('metaTitle') }
}

/**
 * A student's review of a released test: every question with their answer, the correct one, their
 * mark and the lecturer's comment. Not open (switched off, not released, held) → back to the test.
 */
export default async function TestReviewPage({ params }: PageProps<'/t/[code]/review'>) {
  const { code } = await params
  const resolved = await resolveStudentTest(code, 'review')
  if (!resolved.ok) return resolved.screen
  const { testId } = resolved
  const review = await loadPage((ctx) => getTestReview(ctx, testId))
  if (!review.ok) {
    if (review.code === 'CONFLICT') redirect(`/t/${encodeURIComponent(code)}`)
    return <ErrorState code={review.code} />
  }
  const data = review.data
  const t = await getTranslations('tests.review')
  const testHref = `/t/${encodeURIComponent(code)}`

  return (
    <>
      <PageHeader eyebrow={`${t('eyebrow')} · ${data.courseTitle}`} title={data.title} />

      <ReviewTotal
        label={t('total')}
        score={data.score}
        outOf={data.outOf}
        pending={data.pending}
        note={data.joined ? null : t('notJoined')}
      />

      <ReviewQuestions questions={data.questions} viewer="student" />

      <div className="flex flex-col gap-2.5 sm:flex-row">
        <Link href={`${testHref}/practice`} className={buttonVariants({ size: 'lg' })}>
          <RotateCcw aria-hidden="true" data-icon="inline-start" />
          {t('practise')}
        </Link>
        <Link href={testHref} className={buttonVariants({ variant: 'outline', size: 'lg' })}>
          {t('backToTest')}
        </Link>
      </div>
      <p className="text-sm text-muted-foreground">{t('practiseNote')}</p>
    </>
  )
}
