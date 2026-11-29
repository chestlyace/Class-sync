import { Check } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { MARK_PATHS, MARK_VIEWBOX } from '@/components/logo-paths'
import { timeLeftAt } from '../timeline/clock'
import { STILL_TIME } from '../timeline/state'
import { CLASS_SIZE, HERE, LECTURER_INITIALS, LIVE_ROWS, NOT_JOINED, QUESTION_COUNT } from './data'

/**
 * The laptop's live view of the test: Start test, then the time left, then "Multiple choice
 * marked"; the counts; and who is working, away or handed in. The markup is the still time's
 * (lobby, everyone waiting); applyState moves it on.
 */
export function LaptopLive() {
  const t = useTranslations('site.scene.test.laptop')
  const answers = (answered: number) => t('answersOf', { answered, total: QUESTION_COUNT })
  return (
    <div className="lv">
      <div className="lv-bar hide-n">
        <span className="lv-brand">
          <svg viewBox={MARK_VIEWBOX} fill="currentColor">
            {MARK_PATHS.map((d, i) => (
              <path key={i} d={d} />
            ))}
          </svg>
          Clasync
        </span>
        <span className="lv-me">{LECTURER_INITIALS}</span>
      </div>
      <div className="lv-head">
        <div>
          <small>{t('course')}</small>
          <p className="lv-title">{t('title')}</p>
        </div>
        <div className="lv-side">
          <span className="lv-start ph-lobby" data-cs="start-button">
            {t('start')}
          </span>
          <span className="lv-timer ph-running">
            <small>{t('timeLeft')}</small>
            <b data-cs="laptop-timer">{timeLeftAt(STILL_TIME)}</b>
          </span>
          <span className="lv-done ph-ended">
            <Check size="1.1em" strokeWidth={2.6} />
            {t('mcqMarked')}
          </span>
        </div>
      </div>
      <div className="lv-counts">
        <div className="lv-tile">
          <small>{t('joined')}</small>
          <b>{HERE}</b> <i>{t('of', { total: CLASS_SIZE })}</i>
        </div>
        <div className="lv-tile">
          <small>{t('working')}</small>
          <b data-cs="working-count">0</b> <i>{t('of', { total: CLASS_SIZE })}</i>
        </div>
        <div className="lv-tile">
          <small>{t('handedIn')}</small>
          <b data-cs="handed-in-count">0</b> <i>{t('of', { total: CLASS_SIZE })}</i>
        </div>
        <div className="lv-tile hide-n">
          <small>{t('endedForLeaving')}</small>
          <b>0</b>
        </div>
      </div>
      <div className="lv-table">
        <div className="lv-row h">
          <span>{t('columns.student')}</span>
          <span>{t('columns.status')}</span>
          <span>{t('columns.answers')}</span>
          <span>{t('columns.exits')}</span>
        </div>
        {LIVE_ROWS.map((row) => (
          // applyState writes the status (data-s and its label), the answers and the exits.
          <div
            key={row.name}
            className={['lv-row', row.me && 'me', row.wideOnly && 'hide-n'].filter(Boolean).join(' ')}
            data-cs="live-row"
          >
            <span className="nm">{row.name}</span>
            <span className="st" data-s="waiting">
              {t('status.waiting')}
            </span>
            <span>{answers(0)}</span>
            <span>0</span>
          </div>
        ))}
        <div className="lv-row hide-n">
          <span className="nm">{NOT_JOINED}</span>
          <span className="st" data-s="none">
            {t('status.notJoined')}
          </span>
          <span>{answers(0)}</span>
          <span>0</span>
        </div>
      </div>
    </div>
  )
}
