import { Clock, Menu } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { MARK_PATHS, MARK_VIEWBOX } from '@/components/logo-paths'
import { CHECK_IN_CLOSES, CLASS_START, CODES } from './data'

/** The phone's check-in screen: the code typed in, then "Checked in". */
export function CheckInApp() {
  const t = useTranslations('site.scene.checkIn.phone')
  return (
    <div className="app-a" data-cs="check-in-app">
      <div className="appbar">
        <span className="brand">
          <svg viewBox={MARK_VIEWBOX} width="20" height="20" fill="currentColor">
            {MARK_PATHS.map((d, i) => (
              <path key={i} d={d} />
            ))}
          </svg>
          Clasync
        </span>
        <span className="menu">
          <Menu size={14} strokeWidth={2.4} />
        </span>
      </div>
      <div className="app">
        <p className="app-title">{t('title')}</p>
        <p className="desc">{t('desc')}</p>
        <div className="panel">
          <div className="view" data-cs="check-in-form">
            <div className="p-head">
              {t('course')} <span className="badge">{t('badge')}</span>
            </div>
            <div className="p-meta">
              <Clock size={13} strokeWidth={2} />
              {t('closes', { time: CHECK_IN_CLOSES })}
            </div>
            <div className="p-label">{t('codeLabel')}</div>
            <div className="input">
              <span>
                {Array.from(CODES[0]).map((c, i) => (
                  <span key={i} className="k" data-cs="typed-key">
                    {c}
                  </span>
                ))}
              </span>
              <span className="caret" />
            </div>
            <div className="hint">{t('hint')}</div>
            <div className="p-btn" data-cs="check-in-button">
              {t('button')}
            </div>
          </div>
          <div className="ok" data-cs="checked-in">
            <span className="ok-badge">
              <svg
                width="30"
                height="30"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {/* Lucide's check, drawn on with a dash offset. */}
                <path data-cs="tick" d="M20 6 9 17l-5-5" pathLength={1} strokeDasharray="1" strokeDashoffset="0" />
              </svg>
            </span>
            <span className="ok-title">{t('doneTitle')}</span>
            <span className="ok-sub">{t('doneSub', { time: CLASS_START })}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
