import { useTranslations } from 'next-intl'

const TOOLS = ['ca', 'attendance', 'draft'] as const

/**
 * The lecturer's own AI assistant, as a chat card that rises out of the laptop: the question, what
 * the assistant reads and saves, its reply, and the draft it leaves waiting in Clasync. Its gate
 * shows it only for that moment (applyState). The markup is the still time's: nothing typed,
 * nothing shown yet.
 */
export function ChatCard() {
  const t = useTranslations('site.scene.assistant.chat')
  return (
    <div className="ac-gate" data-cs="chat-gate">
      <div className="acard" data-cs="chat" aria-hidden="true">
        <div className="ac-in" data-cs="chat-in">
          <div className="ac-head">
            <span className="mono-l">{t('title')}</span>
            <span className="mv-chip good">{t('connected')}</span>
          </div>
          <div className="ch-me">
            <span data-cs="chat-prompt" />
            <i />
          </div>
          <div className="ch-tools">
            {TOOLS.map((tool) => (
              <span key={tool} data-cs="chat-tool">
                {t(`tools.${tool}`)}
              </span>
            ))}
          </div>
          <div className="ch-bot" data-cs="chat-reply">
            <span data-cs="chat-reply-text" />
          </div>
          <div className="ch-draft" data-cs="chat-draft">
            <div>
              <span className="mono-l">{t('draftLabel')}</span>
              <b>{t('draftTitle')}</b>
            </div>
            <span className="mv-or">{t('draftNote')}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
