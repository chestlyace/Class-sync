import { useTranslations } from 'next-intl'
import { AWAY_SEATS, CLASS_SIZE, HERE, INITIALS, NUDGE_AT } from './data'

/** The room: how many are here, and one seat per student (lit when checked in). */
export function Seats() {
  const t = useTranslations('site.scene.checkIn.seats')
  return (
    <div className="seats" data-cs="seats">
      <div className="seats-in">
        <p className="seat-label">
          <strong>{t('label', { here: HERE, total: CLASS_SIZE })}</strong>
          <span>{t('note', { time: NUDGE_AT })}</span>
        </p>
        <div
          className="chips"
          role="img"
          aria-label={t('chipsLabel', { total: CLASS_SIZE, here: HERE, away: AWAY_SEATS.size })}
        >
          {INITIALS.map((initials, i) =>
            AWAY_SEATS.has(i) ? (
              <span key={i} className="chip">
                {initials}
              </span>
            ) : (
              <span key={i} className="chip on" data-cs="seat-on" data-t={initials}>
                {initials}
              </span>
            ),
          )}
        </div>
      </div>
    </div>
  )
}
