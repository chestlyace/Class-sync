import { useTranslations } from 'next-intl'
import { CLASS_SIZE, CODES, COUNT_BEFORE, HERE } from './data'

/** The classroom projector: a pull-down screen with the check-in code and the live count. */
export function Projector() {
  const t = useTranslations('site.scene.checkIn.projector')
  return (
    <div className="proj" data-cs="projector" aria-hidden="true">
      <div className="proj-case" />
      <div className="proj-roll">
        <div className="proj-sheet" data-cs="projector-sheet">
          <div className="proj-in">
            <div className="proj-top">
              <span>{t('course')}</span>
              <span>{t('status')}</span>
            </div>
            <div className="code">
              {Array.from(CODES[0]).map((c, i) => (
                <span key={i} className="g" data-cs="code-glyph">
                  {c}
                </span>
              ))}
            </div>
            <div className="bar">
              <i data-cs="code-bar" />
            </div>
            <div className="proj-bot">
              <span>{t('enter')}</span>
              <span className="count">
                <span className="roll">
                  <span className="roll-in" data-cs="count-roll">
                    <b>{COUNT_BEFORE}</b>
                    <b>{HERE}</b>
                  </span>
                </span>
                <span>{t('of', { total: CLASS_SIZE })}</span>
              </span>
            </div>
          </div>
        </div>
      </div>
      <div className="proj-pull" data-cs="projector-pull" />
    </div>
  )
}
