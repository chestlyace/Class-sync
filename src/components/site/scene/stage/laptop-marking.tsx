import { useTranslations } from 'next-intl'
import { confirmedBar } from '../timeline/marking-state'
import {
  CONFIRMED_BEFORE,
  HERE,
  MARK_CHOICES,
  QUESTION_MARKS,
  RESULT_BARS,
  STUDENT_NUMBER,
  SUGGESTED_MARK,
} from './data'

/**
 * The laptop's screens after the test: marking the short answers one at a time (her answer, with
 * its suggested mark), then the results, ready to release. They slide in over the live view by the
 * screen's data-screen (applyState). The markup is the still time's.
 */
export function LaptopMarking() {
  const t = useTranslations('site.scene.marking.laptop')
  return (
    <>
      <div className="lx mv">
        <div className="mv-top">
          <span>
            <b className="mv-of">{t('mark.title')}</b>
            {t('mark.status')}
          </span>
          <span className="mv-prog">
            <span data-cs="mark-progress">{t('mark.progress', { count: CONFIRMED_BEFORE, total: HERE })}</span>
            <i>
              <b data-cs="mark-bar" style={{ width: confirmedBar(CONFIRMED_BEFORE) }} />
            </i>
          </span>
        </div>
        <div className="mv-cols">
          <div className="mv-q hide-n">
            <span className="mono-l">{t('mark.question')}</span>
            <p className="mv-prompt">{t('mark.prompt')}</p>
            <p className="mv-guide">
              <b>{t('mark.guideTitle')}</b>
              {t('mark.guideBody')}
            </p>
            <p className="mv-note">{t('mark.hidden')}</p>
          </div>
          <div className="mv-a" data-cs="mark-card">
            <span className="mono-l">{t('mark.student', { n: STUDENT_NUMBER })}</span>
            <p className="mv-ans">{t('mark.answers.a1.text')}</p>
            <div className="mv-sug">
              <b>{t('mark.mark', { mark: SUGGESTED_MARK, max: QUESTION_MARKS })}</b>
              <span className="mv-chip">{t('mark.suggested')}</span>
            </div>
            <p className="mv-why">{t('mark.answers.a1.why')}</p>
            <div className="mv-act">
              <span className="mv-confirm" data-cs="mark-confirm">
                {t('mark.confirm', { mark: SUGGESTED_MARK })}
              </span>
              <span className="mv-or">{t('mark.orPick')}</span>
              <span className="mv-picks">
                {MARK_CHOICES.map((m) => (
                  <i key={m}>{m}</i>
                ))}
              </span>
            </div>
          </div>
        </div>
      </div>
      <div className="lx rv">
        <div className="mv-top">
          <span>
            <b className="mv-of">{t('mark.title')}</b>
            {t('release.results')}
          </span>
          <span className="mv-prog">{t('release.marked')}</span>
        </div>
        <div className="rv-body">
          <div className="rv-stat">
            <span className="mono-l">{t('release.average')}</span>
            <b>{t('release.averageValue')}</b>
          </div>
          <div className="rv-bars">
            {RESULT_BARS.map((bar) => (
              <span
                key={bar.band}
                className={bar.high ? 'hi' : undefined}
                data-l={bar.band}
                style={{ height: bar.height }}
              />
            ))}
          </div>
          <div className="mv-act">
            <span className="mv-confirm" data-cs="release-button">
              {t('release.button')}
            </span>
            <span className="mv-or" data-cs="release-note">
              {t('release.waiting')}
            </span>
          </div>
        </div>
      </div>
    </>
  )
}
