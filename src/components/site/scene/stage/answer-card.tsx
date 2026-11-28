import { Check, MousePointer2, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { MARK_CHOICES, QUESTION_MARKS, SUGGESTED_MARK } from './data'

const GUIDE = [
  { key: 'g1', met: true },
  { key: 'g2', met: true },
  { key: 'g3', met: false },
] as const

/**
 * Her answer as a card that travels from her phone to the front of the laptop, at reading size:
 * checked against the guide, the suggested mark stamped on, the lecturer's comment typed, and
 * confirmed. Its gate shows it only during marking (applyState). The markup is the still time's:
 * "Your answer", nothing ticked, the comment empty.
 */
export function AnswerCard() {
  const t = useTranslations('site.scene.marking.laptop.card')
  return (
    <div className="ac-gate" data-cs="answer-gate">
      <div className="acard" data-cs="answer-card" aria-hidden="true">
        <div className="ac-in" data-cs="answer-card-in">
          <div className="ac-head">
            <span className="mono-l ac-who" data-cs="answer-who">
              {t('yourAnswer')}
            </span>
            <span className="mono-l">{t('question')}</span>
          </div>
          <p className="ac-q">{t('prompt')}</p>
          <p className="ac-ans">{t('answer')}</p>
          <div className="ac-more" data-cs="answer-more">
            <ul className="ac-guide">
              {GUIDE.map(({ key, met }) => (
                <li key={key} className={met ? undefined : 'no'} data-cs="guide-item">
                  <span className="ac-mark">{met ? <Check strokeWidth={3.4} /> : <X strokeWidth={3.4} />}</span>
                  {t(`guide.${key}`)}
                </li>
              ))}
            </ul>
            <div className="ac-sug" data-cs="suggestion">
              <b>{t('mark', { mark: SUGGESTED_MARK, max: QUESTION_MARKS })}</b>
              <span className="mv-chip" data-cs="suggestion-chip">
                {t('suggested')}
              </span>
            </div>
            <div className="ac-comment" data-cs="comment">
              <span className="mono-l">{t('commentLabel')}</span>
              <div className="ac-box" data-cs="comment-box">
                <span data-cs="comment-typed" />
                <i />
              </div>
            </div>
            <div className="ac-act" data-cs="card-actions">
              <span className="mv-confirm" data-cs="card-confirm">
                {t('confirm', { mark: SUGGESTED_MARK })}
              </span>
              <span className="mv-or">{t('orPick')}</span>
              <span className="mv-picks">
                {MARK_CHOICES.map((m) => (
                  <i key={m}>{m}</i>
                ))}
              </span>
            </div>
          </div>
          <MousePointer2 className="acur" data-cs="card-cursor" strokeWidth={1.6} />
        </div>
      </div>
    </div>
  )
}
