import type { SceneChapter } from '@/lib/site/features'

/**
 * The captions under the stage, in reading order. `key` is under `site.scene` in the message files.
 * Later chapters append theirs; chapters find each caption's element by `id` (els.captions).
 * `chapter` is the part of the class each caption belongs to: a page lists its own chapter's
 * captions in the still layout (server render, no JavaScript, reduced motion on the home page) and
 * under a frozen frame, and hides the others from assistive technology (stage/captions.tsx).
 */
export const CAPTIONS = [
  { id: 'codeUp', key: 'checkIn.captions.codeUp', chapter: 'checkIn' },
  { id: 'typeIn', key: 'checkIn.captions.typeIn', chapter: 'checkIn' },
  { id: 'present', key: 'checkIn.captions.present', chapter: 'checkIn' },
  { id: 'startRoom', key: 'test.captions.startRoom', chapter: 'test' },
  { id: 'saved', key: 'test.captions.saved', chapter: 'test' },
  { id: 'offline', key: 'test.captions.offline', chapter: 'test' },
  { id: 'exitLogged', key: 'test.captions.exitLogged', chapter: 'test' },
  { id: 'mcqMarks', key: 'test.captions.mcqMarks', chapter: 'test' },
  { id: 'answerReaches', key: 'marking.captions.answerReaches', chapter: 'marking' },
  { id: 'againstGuide', key: 'marking.captions.againstGuide', chapter: 'marking' },
  { id: 'youDecide', key: 'marking.captions.youDecide', chapter: 'marking' },
  { id: 'releaseReady', key: 'marking.captions.releaseReady', chapter: 'marking' },
  { id: 'herMark', key: 'ca.captions.herMark', chapter: 'ca' },
  { id: 'addsUp', key: 'ca.captions.addsUp', chapter: 'ca' },
  { id: 'slipping', key: 'ca.captions.slipping', chapter: 'ca' },
  { id: 'excel', key: 'ca.captions.excel', chapter: 'ca' },
  { id: 'becomesPractice', key: 'revision.captions.becomesPractice', chapter: 'revision' },
  { id: 'neverCounts', key: 'revision.captions.neverCounts', chapter: 'revision' },
  { id: 'notesByTopic', key: 'revision.captions.notesByTopic', chapter: 'revision' },
  { id: 'nextClass', key: 'revision.captions.nextClass', chapter: 'revision' },
  { id: 'ask', key: 'assistant.captions.ask', chapter: 'assistant' },
  { id: 'reads', key: 'assistant.captions.reads', chapter: 'assistant' },
  { id: 'drafts', key: 'assistant.captions.drafts', chapter: 'assistant' },
  { id: 'nothingSent', key: 'assistant.captions.nothingSent', chapter: 'assistant' },
] as const satisfies ReadonlyArray<{ id: string; key: string; chapter: SceneChapter }>

export type CaptionId = (typeof CAPTIONS)[number]['id']
