import { useTranslations } from 'next-intl'
import { FLYING_QUESTIONS } from './data'

/**
 * The test's questions flying from the laptop to her phone as it is turned into practice. Their
 * gate shows them only while they fly (applyState).
 */
export function QuestionFlies() {
  const t = useTranslations('site.scene.revision')
  return (
    <div className="ac-gate" data-cs="questions-gate" aria-hidden="true">
      {FLYING_QUESTIONS.map((n) => (
        <span key={n} className="qf" data-cs="question-fly">
          {t('fly', { n })}
        </span>
      ))}
    </div>
  )
}
