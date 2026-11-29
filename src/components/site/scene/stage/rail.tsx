import { useTranslations } from 'next-intl'

/** The time rail's items, in class order; item i links to the i-th feature page (FEATURE_SLUGS). */
export const RAIL_KEYS = ['checkIn', 'test', 'marking', 'ca', 'revision', 'assistant'] as const

/**
 * The class day along the bottom of the pinned stage; it fills as the class plays and marks the
 * current part. Pinned mode only, hidden from assistive technology (the Features menu has the
 * same links); a click on an item opens that feature's page (engine.ts).
 */
export function Rail() {
  const t = useTranslations('site.scene.shared.rail')
  return (
    <div className="rail" data-cs="rail" aria-hidden="true">
      <div className="rail-line">
        <i data-cs="rail-fill" />
      </div>
      <ol>
        {RAIL_KEYS.map((key, i) => (
          // The first item is current at the still time (state.ts, RAIL_ENDS).
          <li key={key} className={i === 0 ? 'now' : undefined} data-cs="rail-item">
            <span>{t(`${key}.time`)}</span>
            <b>{t(`${key}.label`)}</b>
          </li>
        ))}
      </ol>
    </div>
  )
}

/** "Scroll to start the class", at the bottom left until the class starts. Pinned mode only. */
export function ScrollCue({ label }: { label: string }) {
  return (
    <div className="cue" data-cs="cue" aria-hidden="true">
      <i />
      {label}
    </div>
  )
}
