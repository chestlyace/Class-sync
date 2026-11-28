import { useTranslations } from 'next-intl'
import { CAPTIONS } from '../timeline/captions'
import { clockAt } from '../timeline/clock'
import { STILL_TIME } from '../timeline/state'

/**
 * The captions, as real text in reading order: a list in the still layout, one at a time in
 * pinned mode. The class clock above them is decoration (it changes at animation rate).
 */
export function Captions() {
  const t = useTranslations('site.scene')
  return (
    <div className="caps">
      <time className="capclock" data-cs="clock" aria-hidden="true">
        {clockAt(STILL_TIME)}
      </time>
      {CAPTIONS.map(({ id, key, still }) => (
        <p key={id} className="cap" data-cs={`caption-${id}`} data-still={still ? '' : undefined}>
          <strong>{t(key)}</strong>
        </p>
      ))}
    </div>
  )
}
