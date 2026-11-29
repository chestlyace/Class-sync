import { useTranslations } from 'next-intl'

/**
 * The laptop's tests screen for the course: the quiz, released, and the catch-up test the
 * assistant drafted, which only the lecturer can start. It slides in over the practice screen by
 * the screen's data-screen (applyState). The markup is the still time's (a draft, not started).
 */
export function LaptopDrafts() {
  const t = useTranslations('site.scene.assistant.laptop')
  return (
    <div className="lx dv">
      <div className="mv-top">
        <span>
          <b className="mv-of">{t('title')}</b>
          {t('status')}
        </span>
        <span className="mv-prog">{t('count')}</span>
      </div>
      <div>
        <div className="dv-row">
          <div>
            <b>{t('first.title')}</b>
            <small>{t('first.note')}</small>
          </div>
          <span className="mv-chip good">{t('first.chip')}</span>
        </div>
        <div className="dv-row new">
          <div>
            <b>{t('catchUp.title')}</b>
            <small data-cs="catch-up-note">{t('catchUp.draftNote')}</small>
          </div>
          <span className="cv-btn" data-cs="catch-up-button">
            {t('catchUp.start')}
          </span>
        </div>
      </div>
      <p className="mv-note dv-foot">{t('foot')}</p>
    </div>
  )
}
