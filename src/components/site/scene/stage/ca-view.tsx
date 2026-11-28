import { useTranslations } from 'next-intl'
import { barWidth } from '../timeline/ca-state'
import { CA_MAX, CA_PARTS, CA_TOTAL } from './data'

const LINES = ['attendance', 'assignments', 'tests', 'participation'] as const

/**
 * Her own CA on her phone (a view of the test runner, by its data-view), once it has added itself
 * up: the total and its four parts. Only she and her lecturer see it.
 */
export function CaView() {
  const t = useTranslations('site.scene.ca.phone')
  const tShared = useTranslations('site.scene.shared')
  const part = (line: (typeof LINES)[number]) => {
    const p = CA_PARTS[line]
    return 'value' in p ? { value: p.value, max: p.max } : { value: p.after, max: p.max }
  }
  return (
    <div className="tv tv-ca">
      <span className="tv-eyebrow">{t('eyebrow')}</span>
      <span className="tv-big">{tShared('score', { value: CA_TOTAL.plus, max: CA_MAX })}</span>
      <div className="pc-rows">
        {LINES.map((line) => {
          const { value, max } = part(line)
          return (
            <div key={line}>
              <span>{t(line)}</span>
              <b>{tShared('score', { value, max })}</b>
              <i>
                <u style={{ width: barWidth(value, max) }} />
              </i>
            </div>
          )
        })}
      </div>
      <p>{t('private')}</p>
    </div>
  )
}
