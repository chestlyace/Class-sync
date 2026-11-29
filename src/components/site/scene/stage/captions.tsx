import { useTranslations } from 'next-intl'
import type { SceneChapter } from '@/lib/site/features'
import { CAPTIONS } from '../timeline/captions'
import { clockAt } from '../timeline/clock'
import { STILL_TIME } from '../timeline/state'

/**
 * The captions, as real text in reading order: a list in the still layout, one at a time in
 * pinned mode. All of them are in the stage (the timeline fades each in and out, a window's first
 * moment may still show the chapter before), but only the page's own `chapter` counts: the still
 * layout lists those (`data-still`), and the other chapters' are hidden from assistive technology.
 * The class clock above them is decoration (it changes at animation rate).
 */
export function Captions({ chapter }: { chapter: SceneChapter }) {
  const t = useTranslations('site.scene')
  return (
    <div className="caps" data-cs="caps">
      <time className="capclock" data-cs="clock" aria-hidden="true">
        {clockAt(STILL_TIME)}
      </time>
      {CAPTIONS.map(({ id, key, chapter: own }) => (
        <p
          key={id}
          className="cap"
          data-cs={`caption-${id}`}
          data-still={own === chapter ? '' : undefined}
          aria-hidden={own === chapter ? undefined : true}
        >
          <strong>{t(key)}</strong>
        </p>
      ))}
    </div>
  )
}

/**
 * Under a frozen frame (reduced motion on a feature page): the chapter's captions as plain text in
 * the page flow, in order, so all of the page's scene text can be read while the stage shows one
 * moment. Shown only with `.cs[data-frozen]` (scene.css); the stage's own captions are then hidden
 * from assistive technology (engine.ts), so nothing is read twice.
 */
export function CaptionList({ chapter }: { chapter: SceneChapter }) {
  const t = useTranslations('site.scene')
  return (
    <ol className="caps-list" data-caption-list="">
      {CAPTIONS.filter((caption) => caption.chapter === chapter).map(({ id, key }) => (
        <li key={id} className="cap">
          <strong>{t(key)}</strong>
        </li>
      ))}
    </ol>
  )
}
