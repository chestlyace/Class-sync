import { ListChecks, NotebookPen } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import { RowFigure, RowLink, Rows } from '@/components/rows'
import { formatDecimal } from '@/lib/number-format'
import type { Locale } from '@/i18n/locale'
import type { NewResult } from '@/server/today/results'

/** Student Today: marks and test results from the last two weeks. Nothing when there are none. */
export async function NewResults({ results, locale }: { results: NewResult[]; locale: Locale }) {
  if (results.length === 0) return null
  const t = await getTranslations('dashboard.results')
  return (
    <section aria-labelledby="new-results" className="flex flex-col gap-3.5">
      <h2 id="new-results" className="text-lg font-semibold">
        {t('title')}
      </h2>
      <Rows>
        {results.map((r) => {
          const course = `/courses/${encodeURIComponent(r.courseId)}`
          return (
            <RowLink
              key={`${r.kind}-${r.id}`}
              href={r.kind === 'test' ? `${course}/tests` : `/assignments/${encodeURIComponent(r.id)}`}
              icon={r.kind === 'test' ? ListChecks : NotebookPen}
              title={r.title}
              meta={`${r.kind === 'test' ? t('test') : t('assignment')} · ${r.courseTitle}`}
              side={<RowFigure value={formatDecimal(r.score, locale)} total={r.outOf} caption={t('yourMark')} />}
            />
          )
        })}
      </Rows>
    </section>
  )
}
