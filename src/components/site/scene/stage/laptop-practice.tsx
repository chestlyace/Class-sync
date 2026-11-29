import { useTranslations } from 'next-intl'

const QUESTIONS = [
  { key: 'q3', wideOnly: false },
  { key: 'q4', wideOnly: false },
  { key: 'q5', wideOnly: false },
  { key: 'q6', wideOnly: true },
] as const

/**
 * The laptop's practice screen: the ended test, its questions, and Turn into practice. It slides
 * in over the CA by the screen's data-screen (applyState). The markup is the still time's (not
 * turned yet).
 */
export function LaptopPractice() {
  const t = useTranslations('site.scene.revision.laptop')
  return (
    <div className="lx pv">
      <div className="mv-top">
        <span>
          <b className="mv-of">{t('title')}</b>
          {t('status')}
        </span>
        <span className="cv-btn" data-cs="practice-button">
          {t('turn')}
        </span>
      </div>
      <div>
        {QUESTIONS.map(({ key, wideOnly }) => (
          <div key={key} className={wideOnly ? 'pv-q hide-n' : 'pv-q'}>
            {t(`questions.${key}`)}
          </div>
        ))}
        <p className="mv-note pv-more">{t('more')}</p>
      </div>
    </div>
  )
}
