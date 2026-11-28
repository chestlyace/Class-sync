import { useFormatter, useTranslations } from 'next-intl'
import { SLIPPING_LABEL, SLIPPING_TOTAL } from './data'

/**
 * The student who is slipping, as a card that rises from the laptop once it shows the whole
 * class: his CA, why, and a catch-up test only he will see. Its gate shows it only for that
 * moment (applyState). Styled by card.css and ca-card.css (the big total).
 */
export function SlipCard() {
  const t = useTranslations('site.scene.ca')
  const format = useFormatter()
  return (
    <div className="ac-gate" data-cs="slip-gate">
      <div className="acard" data-cs="slip" aria-hidden="true">
        <div className="ac-in">
          <div className="ac-head">
            <span className="mono-l">{SLIPPING_LABEL}</span>
            <span className="mv-chip bad">{t('slip.chip')}</span>
          </div>
          <div className="ca-total">
            <b>{format.number(SLIPPING_TOTAL)}</b>
            <span>{t('card.total')}</span>
          </div>
          <p className="ac-q">{t('slip.text')}</p>
          <div className="ac-act">
            <span className="mv-confirm">{t('slip.action')}</span>
            <span className="mv-or">{t('slip.note')}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
