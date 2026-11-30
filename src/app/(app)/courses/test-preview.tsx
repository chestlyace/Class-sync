import { ChevronDown, Eye } from 'lucide-react'
import { getLocale, getTranslations } from 'next-intl/server'
import { Eyebrow } from '@/components/page-header'
import { formatDecimal } from '@/lib/number-format'

/** One question as a student sees it: no correct option, no marking guide. */
export type PreviewQuestion = {
  kind: 'mcq' | 'short'
  prompt: string
  /** Already resolved against the test's default mark. */
  mark: number
  options: string[]
}

/**
 * The paper as students see it, read-only, folded away until opened. The caller strips the answer
 * key before handing the questions over, so it never reaches the page. Shown in the lecturer's order;
 * a shuffled test says each student gets its own order.
 */
export async function TestPreview({ questions, shuffle }: { questions: PreviewQuestion[]; shuffle: boolean }) {
  const [t, tq, locale] = await Promise.all([
    getTranslations('tests.lecturer.preview'),
    getTranslations('tests.student.question'),
    getLocale(),
  ])
  if (questions.length === 0) return null

  return (
    <details className="group rounded-3xl border bg-card">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-5 py-3 [&::-webkit-details-marker]:hidden">
        <Eye aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-medium">{t('title')}</span>
          <span className="text-sm text-muted-foreground">{t('summary', { count: questions.length })}</span>
        </span>
        <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div className="flex flex-col gap-4 border-t p-4 sm:p-5">
        <p className="text-sm text-muted-foreground">{shuffle ? t('shuffled') : t('inOrder')}</p>
        <ol className="flex flex-col gap-4">
          {questions.map((q, i) => (
            <li key={i} className="flex flex-col gap-4 rounded-3xl border p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Eyebrow>
                  {t('questionN', { n: i + 1 })} · {q.kind === 'mcq' ? tq('kindMcq') : tq('kindShort')}
                </Eyebrow>
                <span className="rounded-full border px-2.5 py-0.5 font-mono text-xs">
                  {tq('mark', { n: q.mark, mark: formatDecimal(q.mark, locale) })}
                </span>
              </div>
              <p className="text-lg font-medium whitespace-pre-wrap break-words">{q.prompt}</p>
              {q.kind === 'mcq' ? (
                <ul className="flex flex-col gap-2.5">
                  {q.options.map((option, j) => (
                    <li key={j} className="flex min-h-14 items-center gap-3 rounded-2xl border px-4 py-3">
                      <span aria-hidden="true" className="size-5 shrink-0 rounded-full border-2 border-muted-foreground/50" />
                      <span className="min-w-0 break-words">{option}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="flex flex-col gap-1.5">
                  <span className="text-sm font-medium">{tq('answerLabel')}</span>
                  <div aria-hidden="true" className="min-h-24 rounded-2xl border border-dashed" />
                </div>
              )}
            </li>
          ))}
        </ol>
      </div>
    </details>
  )
}
