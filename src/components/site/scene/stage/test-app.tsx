import { Check, Clock } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { timeLeftAt } from '../timeline/clock'
import { STILL_TIME } from '../timeline/state'
import { QUESTION_COUNT, QUESTIONS } from './data'

const OPTION_KEYS = ['o1', 'o2', 'o3', 'o4'] as const

/**
 * The phone's test runner, which slides up over the check-in screen when the test starts: the
 * waiting screen, the questions, "Handed in", and the network notices. Later chapters' screens
 * (her answer, the result, ...) are `children`, shown by `data-view` (applyState). The markup is
 * the still time's: waiting, question 4 ready behind it. Not shown in the still layout.
 */
export function TestApp({ children }: { children?: ReactNode }) {
  const t = useTranslations('site.scene.test.phone')
  const first = QUESTIONS[0]
  return (
    <div className="app-b" data-cs="test-app" data-view="wait">
      <div className="tb-top">
        <div>
          <b>{t('title')}</b>
          <small>{t('sub')}</small>
        </div>
        <div className="tb-timer">
          <Clock size={12} strokeWidth={2.2} />
          <span data-cs="test-timer">{timeLeftAt(STILL_TIME)}</span>
        </div>
      </div>
      <div className="tb-prog">
        <i data-cs="test-progress" style={{ width: first.progress }} />
      </div>
      <div className="tb-views">
        <div className="tv tv-wait">
          <span className="tv-eyebrow">{t('wait.eyebrow')}</span>
          <span className="tv-title">{t('title')}</span>
          <p>{t('wait.p1')}</p>
          <p>{t('wait.p2')}</p>
        </div>
        <div className="tv tv-q">
          <div className="q-body" data-cs="question-body">
            <span className="tv-qn" data-cs="question-number">
              {t('question.number', { n: first.n, total: QUESTION_COUNT })}
            </span>
            <span className="tv-qt" data-cs="question-text">
              {t(`question.${first.key}.text`)}
            </span>
            {OPTION_KEYS.map((o) => (
              <span key={o} className="opt" data-cs="option">
                {t(`question.${first.key}.${o}`)}
              </span>
            ))}
          </div>
          <div className="tv-foot">
            <span className="sync" data-cs="sync">
              <Check size={12} strokeWidth={2.6} />
              <span data-cs="sync-text">{t('question.saved')}</span>
            </span>
            <span className="tv-next" data-cs="next-button">
              {t('question.next')}
            </span>
          </div>
        </div>
        <div className="tv tv-done">
          <span className="ok-badge">
            <Check size={30} strokeWidth={2.6} />
          </span>
          <span className="tv-title">{t('done.title')}</span>
          <p>{t('done.p1')}</p>
          <p>{t('done.p2')}</p>
        </div>
        {children}
      </div>
      <div className="net" data-cs="net" data-n="">
        {t('net.offline')}
      </div>
    </div>
  )
}

/** The other app she glances at during the test (her class group chat), behind the test runner. */
export function OtherApp() {
  const t = useTranslations('site.scene.test.phone.otherApp')
  return (
    <div className="sw-card" data-cs="other-app">
      <div className="sw-head">{t('group')}</div>
      <span className="sw-b in">{t('incoming')}</span>
      <span className="sw-b out">{t('outgoing')}</span>
    </div>
  )
}
