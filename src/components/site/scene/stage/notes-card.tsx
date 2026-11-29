import { Search } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { NOTE_FILES } from './data'

/**
 * Her course notes as a card that opens beside her phone: the topic, a search that finds the
 * words in the notes, and the topic's files. Its gate shows it only for that moment (applyState).
 * The markup is the still time's: nothing typed, nothing found.
 */
export function NotesCard() {
  const t = useTranslations('site.scene.revision.notes')
  return (
    <div className="ac-gate" data-cs="notes-gate">
      <div className="acard" data-cs="notes-card" aria-hidden="true">
        <div className="ac-in" data-cs="notes-card-in">
          <div className="ac-head">
            <span className="mono-l">{t('course')}</span>
            <span className="mono-l">{t('kind')}</span>
          </div>
          <div className="ac-box focus n-search">
            <Search size={16} strokeWidth={2.2} />
            <span data-cs="search-typed" />
            <i />
          </div>
          <p className="ac-q n-title">{t('title')}</p>
          <p className="n-ex">
            {t('excerptBefore')}
            <mark data-cs="search-hit">{t('excerptHit')}</mark>
            {t('excerptAfter')}
          </p>
          <div className="n-files">
            {NOTE_FILES.map(({ key, kind }) => (
              <div key={key}>
                <b className={`ft ${kind}`}>{t(`files.${key}.badge`)}</b>
                <span>{t(`files.${key}.name`)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
