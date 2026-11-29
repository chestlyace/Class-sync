import { useTranslations } from 'next-intl'
import { OPTION_KEYS } from '../timeline/text'
import { PRACTICE_QUESTION, PRACTICE_SCORE, QUESTION_COUNT } from './data'

/**
 * Practice on her phone, after class (views of the test runner, by its data-view): the test
 * turned into practice that never counts, a question answered with the explanation after it, and
 * the end of the round. The markup is the still time's (nothing answered).
 */
export function PracticeViews() {
  const t = useTranslations('site.scene.revision.phone')
  const tShared = useTranslations('site.scene.shared')
  return (
    <>
      <div className="tv tv-prac">
        <span className="tv-eyebrow">{t('intro.eyebrow')}</span>
        <span className="tv-title">{t('intro.title')}</span>
        <p>{t('intro.p1')}</p>
        <p>{t('intro.p2')}</p>
        <span className="tv-wide">{t('intro.start')}</span>
      </div>
      <div className="tv tv-pq">
        <span className="tv-qn">{t('question.number', { n: PRACTICE_QUESTION, total: QUESTION_COUNT })}</span>
        <span className="tv-qt2">{t('question.text')}</span>
        {OPTION_KEYS.slice(0, 3).map((o) => (
          <span key={o} className="popt" data-cs="practice-option">
            {t(`question.${o}`)}
          </span>
        ))}
        <div className="pfb" data-cs="practice-feedback">
          <b>{t('question.answer')}</b> {t('question.why')}
        </div>
        <span className="tv-wide">{t('question.next')}</span>
      </div>
      <div className="tv tv-pend">
        <span className="tv-eyebrow">{t('done.eyebrow')}</span>
        <span className="tv-big">{tShared('score', { value: PRACTICE_SCORE, max: QUESTION_COUNT })}</span>
        <p>{t('done.note')}</p>
        <span className="tv-wide">{t('done.again')}</span>
      </div>
    </>
  )
}
