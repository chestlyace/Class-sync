import { useFormatter, useTranslations } from 'next-intl'
import { CA_CLASS } from './data'

const COLUMNS = ['student', 'attendance', 'assignments', 'tests', 'participation', 'ca'] as const

/**
 * The laptop's CA screen: the whole class's CA, her row marked and the student who is slipping
 * in red, with Export to Excel. It slides in over the results by the screen's data-screen
 * (applyState). The markup is the still time's (not exported yet).
 */
export function LaptopCa() {
  const t = useTranslations('site.scene.ca.laptop')
  const format = useFormatter()
  return (
    <div className="lx cv">
      <div className="mv-top">
        <span>
          <b className="mv-of">{t('title')}</b>
          {t('status')}
        </span>
        <span className="cv-btn" data-cs="export-button">
          {t('export')}
        </span>
      </div>
      <div>
        <div className="cv-row h">
          {COLUMNS.map((c) => (
            <span key={c}>{t(`columns.${c}`)}</span>
          ))}
        </div>
        {CA_CLASS.map((row) => (
          <div
            key={row.name}
            className={['cv-row', row.me && 'me', row.slip && 'slip', row.wideOnly && 'hide-n'].filter(Boolean).join(' ')}
          >
            <span className="nm">{row.name}</span>
            {row.parts.map((value, i) => (
              <span key={i}>{format.number(value)}</span>
            ))}
            <span>{format.number(row.ca)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
