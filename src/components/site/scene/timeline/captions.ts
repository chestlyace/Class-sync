/**
 * The captions under the stage, in reading order. `key` is under `site.scene` in the message files.
 * Later chapters append theirs; chapters find each caption's element by `id` (els.captions).
 */
export const CAPTIONS = [
  { id: 'codeUp', key: 'checkIn.captions.codeUp' },
  { id: 'typeIn', key: 'checkIn.captions.typeIn' },
  { id: 'present', key: 'checkIn.captions.present' },
] as const

export type CaptionId = (typeof CAPTIONS)[number]['id']
