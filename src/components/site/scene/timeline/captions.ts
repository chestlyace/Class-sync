/**
 * The captions under the stage, in reading order. `key` is under `site.scene` in the message files.
 * Later chapters append theirs; chapters find each caption's element by `id` (els.captions).
 * `still` marks the check-in captions: the still layout (server render, no JavaScript, reduced
 * motion on the home page) is the check-in still and lists only those.
 */
export const CAPTIONS = [
  { id: 'codeUp', key: 'checkIn.captions.codeUp', still: true },
  { id: 'typeIn', key: 'checkIn.captions.typeIn', still: true },
  { id: 'present', key: 'checkIn.captions.present', still: true },
  { id: 'startRoom', key: 'test.captions.startRoom', still: false },
  { id: 'saved', key: 'test.captions.saved', still: false },
  { id: 'offline', key: 'test.captions.offline', still: false },
  { id: 'exitLogged', key: 'test.captions.exitLogged', still: false },
  { id: 'mcqMarks', key: 'test.captions.mcqMarks', still: false },
  { id: 'answerReaches', key: 'marking.captions.answerReaches', still: false },
  { id: 'againstGuide', key: 'marking.captions.againstGuide', still: false },
  { id: 'youDecide', key: 'marking.captions.youDecide', still: false },
  { id: 'releaseReady', key: 'marking.captions.releaseReady', still: false },
  { id: 'herMark', key: 'ca.captions.herMark', still: false },
  { id: 'addsUp', key: 'ca.captions.addsUp', still: false },
  { id: 'slipping', key: 'ca.captions.slipping', still: false },
  { id: 'excel', key: 'ca.captions.excel', still: false },
  { id: 'becomesPractice', key: 'revision.captions.becomesPractice', still: false },
  { id: 'neverCounts', key: 'revision.captions.neverCounts', still: false },
  { id: 'notesByTopic', key: 'revision.captions.notesByTopic', still: false },
  { id: 'nextClass', key: 'revision.captions.nextClass', still: false },
  { id: 'ask', key: 'assistant.captions.ask', still: false },
  { id: 'reads', key: 'assistant.captions.reads', still: false },
  { id: 'drafts', key: 'assistant.captions.drafts', still: false },
  { id: 'nothingSent', key: 'assistant.captions.nothingSent', still: false },
] as const

export type CaptionId = (typeof CAPTIONS)[number]['id']
