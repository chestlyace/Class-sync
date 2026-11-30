import { Check, Clock, MessageSquare, X } from 'lucide-react'
import { getLocale, getTranslations } from 'next-intl/server'
import { Eyebrow, Panel } from '@/components/page-header'
import { Badge } from '@/components/ui/badge'
import { formatDecimal } from '@/lib/number-format'
import { cn } from '@/lib/utils'
import type { ReviewQuestion } from '@/server/tests/review'

/** Who is reading: the student about their own answers, or the lecturer about a student's. */
type Viewer = 'student' | 'lecturer'

/** The paper's total, with a note (e.g. never joined) and the short answers still to mark. */
export async function ReviewTotal({
  label,
  score,
  outOf,
  pending,
  note,
}: {
  label: string
  score: number
  outOf: number
  pending: number
  note: string | null
}) {
  const [tr, locale] = await Promise.all([getTranslations('tests.released'), getLocale()])
  const num = (value: number) => formatDecimal(value, locale)
  return (
    <Panel className="flex flex-col items-center gap-2 py-8 text-center">
      <Eyebrow>{label}</Eyebrow>
      <span className="font-display text-[min(16vw,5rem)] leading-none">
        {tr('score', { score: num(score), outOf: num(outOf) })}
      </span>
      {note && <p className="text-muted-foreground">{note}</p>}
      {pending > 0 && <p className="font-medium">{tr('pendingNote', { count: pending })}</p>}
    </Panel>
  )
}

/**
 * A marked paper, question by question: the student's answer, the correct one, the mark and the
 * lecturer's comment. Shared by the student's review and the lecturer's view of one student.
 */
export async function ReviewQuestions({ questions, viewer }: { questions: ReviewQuestion[]; viewer: Viewer }) {
  const [tr, locale] = await Promise.all([getTranslations('tests.released'), getLocale()])
  const num = (value: number) => formatDecimal(value, locale)
  return (
    <ol className="flex flex-col gap-3">
      {questions.map((q) => (
        <li key={q.id} className="flex flex-col gap-4 rounded-3xl border bg-card p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-1">
              <Eyebrow>
                {tr('question', { n: q.number })} · {tr(`kind.${q.kind}`)}
              </Eyebrow>
              <p className="font-medium break-words whitespace-pre-wrap">{q.prompt}</p>
            </div>
            {q.mark === null ? (
              <Badge variant="outline" className="shrink-0">
                <Clock aria-hidden="true" />
                {tr('pending')}
              </Badge>
            ) : (
              <span className="shrink-0 font-mono text-base font-semibold whitespace-nowrap">
                {tr('mark', { mark: num(q.mark), outOf: num(q.outOf) })}
              </span>
            )}
          </div>
          {q.kind === 'mcq' ? <McqReview question={q} viewer={viewer} /> : <ShortReview question={q} viewer={viewer} />}
          {q.comment && (
            <div className="flex items-start gap-2.5 rounded-2xl bg-muted px-4 py-3 text-sm">
              <MessageSquare aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div className="flex min-w-0 flex-col gap-0.5">
                <Eyebrow className="text-[11px]">{tr('comment')}</Eyebrow>
                <p className="break-words whitespace-pre-wrap">{q.comment}</p>
              </div>
            </div>
          )}
        </li>
      ))}
    </ol>
  )
}

/** The options in the lecturer's order: the correct one and the student's pick are named, never shown by colour alone. */
async function McqReview({ question, viewer }: { question: ReviewQuestion; viewer: Viewer }) {
  const t = await getTranslations('tests.review')
  const tp = await getTranslations('tests.lecturer.paper')
  const answered = question.options.some((o) => o.picked)
  return (
    <div className="flex flex-col gap-2">
      <ul className="flex flex-col gap-2">
        {question.options.map((o) => {
          const wrongPick = o.picked && !o.isCorrect
          return (
            <li
              key={o.id}
              className={cn(
                'flex flex-wrap items-start gap-x-3 gap-y-1.5 rounded-2xl border px-4 py-3 text-sm',
                o.isCorrect && 'border-foreground bg-muted',
                wrongPick && 'border-destructive bg-destructive/5',
                !o.isCorrect && !wrongPick && 'text-muted-foreground',
              )}
            >
              {/* A floor on the text's width, so two badges wrap below it instead of squeezing it. */}
              <span className="min-w-40 flex-1 break-words">{o.text}</span>
              <span className="flex flex-wrap gap-1.5">
                {o.picked && (
                  <Badge variant={o.isCorrect ? 'secondary' : 'destructive'}>
                    {o.isCorrect ? <Check aria-hidden="true" /> : <X aria-hidden="true" />}
                    {viewer === 'student' ? t('yourAnswer') : tp('answer')}
                  </Badge>
                )}
                {o.isCorrect && (
                  <Badge>
                    <Check aria-hidden="true" />
                    {t('correctAnswer')}
                  </Badge>
                )}
              </span>
            </li>
          )
        })}
      </ul>
      {!answered && <p className="text-sm text-muted-foreground">{t('noAnswer')}</p>}
    </div>
  )
}

/** The student's answer, then what the lecturer was looking for. */
async function ShortReview({ question, viewer }: { question: ReviewQuestion; viewer: Viewer }) {
  const t = await getTranslations('tests.review')
  const tp = await getTranslations('tests.lecturer.paper')
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1 rounded-2xl border px-4 py-3">
        <Eyebrow className="text-[11px]">{viewer === 'student' ? t('yourAnswer') : tp('answer')}</Eyebrow>
        {question.answerText ? (
          <p className="text-sm break-words whitespace-pre-wrap">{question.answerText}</p>
        ) : (
          <p className="text-sm text-muted-foreground">{t('noAnswer')}</p>
        )}
      </div>
      {question.guide && (
        <div className="flex flex-col gap-1 rounded-2xl bg-muted/60 px-4 py-3">
          <Eyebrow className="text-[11px]">{viewer === 'student' ? t('lookingFor') : tp('guide')}</Eyebrow>
          <p className="text-sm break-words whitespace-pre-wrap">{question.guide}</p>
        </div>
      )}
    </div>
  )
}
