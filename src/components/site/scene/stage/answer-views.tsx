import { useTranslations } from 'next-intl'
import { HANDED_IN_AT, RESULT } from './data'

/**
 * Her screens on the phone after the test (children of the test runner): her short answer waiting
 * to be marked (the answer card lifts off it), then her released result.
 */
export function AnswerViews() {
  const t = useTranslations('site.scene.marking.phone')
  return (
    <>
      <div className="tv tv-ans" data-cs="answer-view">
        <span className="tv-eyebrow">{t('answers.eyebrow')}</span>
        <span className="tv-qn">{t('answers.label')}</span>
        <span className="tv-qt2">{t('answers.question')}</span>
        <p className="tv-abox">{t('answers.answer')}</p>
        <p>{t('answers.status', { time: HANDED_IN_AT })}</p>
      </div>
      <div className="tv tv-result">
        <span className="tv-eyebrow">{t('result.eyebrow')}</span>
        {/* The CA chapter flies this mark into her CA. */}
        <span className="tv-big" data-cs="result-mark">
          {RESULT.total}
        </span>
        <div className="res-rows">
          <div>
            <span>{t('result.choice')}</span>
            <b>{RESULT.choice}</b>
          </div>
          <div>
            <span>{t('result.short')}</span>
            <b>{RESULT.short}</b>
          </div>
        </div>
        <p className="tv-quote">{t('result.quote')}</p>
        <span className="tv-wide">{t('result.review')}</span>
      </div>
    </>
  )
}
