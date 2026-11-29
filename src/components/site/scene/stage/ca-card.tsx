import { MousePointer2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { barWidth } from '../timeline/ca-state'
import { CA_PARTS, CA_TOTAL, HER_LABEL, PARTICIPATION_TAPS } from './data'

/**
 * Her CA card, which rises out of the laptop: her total out of 30 and its four lines. Her test
 * mark lands on the Tests line, the total counts itself up, and the lecturer taps +1 for her
 * participation. Its gate shows it only during the CA (applyState). The markup is the still
 * time's: the test mark not in yet, participation at 3.
 */
export function CaCard() {
  const t = useTranslations('site.scene.ca.card')
  const tShared = useTranslations('site.scene.shared')
  const score = (value: number, max: number) => tShared('score', { value, max })
  const { attendance, assignments, tests, participation } = CA_PARTS
  return (
    <div className="ac-gate" data-cs="ca-gate">
      <div className="acard" data-cs="ca-card" aria-hidden="true">
        <div className="ac-in" data-cs="ca-card-in">
          <div className="ac-head">
            <span className="mono-l">{HER_LABEL}</span>
            <span className="mono-l">{t('outOf')}</span>
          </div>
          <div className="ca-total">
            <b data-cs="ca-total">{t('value', { total: CA_TOTAL.before })}</b>
            <span>{t('total')}</span>
            <span className="mv-chip good">{t('onTrack')}</span>
          </div>
          <div className="ca-rows">
            <div className="ca-row" data-cs="ca-row">
              <span>{t('attendance.label')}</span>
              <i>
                <b style={{ width: attendance.bar }} />
              </i>
              <em>{score(attendance.value, attendance.max)}</em>
              <small>{t('attendance.note')}</small>
            </div>
            <div className="ca-row" data-cs="ca-row">
              <span>{t('assignments.label')}</span>
              <i>
                <b style={{ width: assignments.bar }} />
              </i>
              <em>{score(assignments.value, assignments.max)}</em>
              <small>{t('assignments.note')}</small>
            </div>
            <div className="ca-row" data-cs="ca-row">
              <span>{t('tests.label')}</span>
              <i>
                <b data-cs="ca-tests-bar" style={{ width: barWidth(tests.before, tests.max) }} />
              </i>
              <em data-cs="ca-tests-value">{score(tests.before, tests.max)}</em>
              <small data-cs="ca-tests-note">{t('tests.pending')}</small>
            </div>
            <div className="ca-row" data-cs="ca-row">
              <span>{t('participation.label')}</span>
              <i>
                <b data-cs="ca-participation-bar" style={{ width: barWidth(participation.before, participation.max) }} />
              </i>
              <em data-cs="ca-participation-value">{score(participation.before, participation.max)}</em>
              <small className="ca-pm">
                <span>{PARTICIPATION_TAPS[0]}</span>
                <span data-cs="ca-plus">{PARTICIPATION_TAPS[1]}</span>
                {t('participation.note')}
              </small>
            </div>
          </div>
          <MousePointer2 className="acur" data-cs="ca-cursor" strokeWidth={1.6} />
        </div>
      </div>
    </div>
  )
}
