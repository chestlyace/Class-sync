'use client'

import { FileQuestion, NotebookText, Sparkles, Upload } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useId, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldDescription, FieldError, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Spinner } from '@/components/ui/spinner'
import type { ActionResult } from '@/lib/action-result'
import { cn } from '@/lib/utils'
import {
  GENERATE_COUNT_DEFAULT,
  GENERATE_COUNT_MAX,
  GENERATE_IMAGE_MAX_BYTES,
  GENERATE_INSTRUCTIONS_MAX,
  GENERATE_NOTES_MAX,
  GENERATE_UPLOADS_MAX,
  type GenerateMix,
} from '@/server/tests/ai/generate-rules'
import type { QuestionInput } from '@/server/tests/rules'

export type GenerationTopic = { id: string; title: string; items: { id: string; title: string; kind: 'note' | 'file' }[] }

export type Generated = { title: string; questions: QuestionInput[]; skipped: string[] }

const TEXTAREA =
  'w-full min-w-0 rounded-xl border border-input bg-transparent px-3.5 py-2.5 text-base transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm'

const ACCEPT = '.pdf,.docx,image/jpeg,image/png,image/webp,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document'

/** CONFLICT reasons of `generateTestQuestions`, as message keys. */
const REASONS: Record<string, string> = {
  off: 'errorOff',
  cap: 'errorCap',
  rate_limited: 'errorRateLimited',
  unreadable: 'errorUnreadable',
  failed: 'errorFailed',
  empty: 'errorEmpty',
}

async function requestQuestions(form: FormData): Promise<ActionResult<Generated> | null> {
  try {
    const res = await fetch('/api/tests/generate', { method: 'POST', body: form })
    const body = (await res.json().catch(() => null)) as ActionResult<Generated> | null
    return body && typeof body === 'object' && 'ok' in body ? body : null
  } catch {
    return null
  }
}

/**
 * "Generate with AI": drafts questions from notes already in the course, or copies the questions
 * of an uploaded paper (PDF, Word, photo) into the site's format. The questions are handed to the
 * editor, never saved here: the lecturer reviews them and saves the test as usual.
 */
export function TestGenerate({
  courseId,
  topics,
  defaultMark,
  room,
  onGenerated,
}: {
  courseId: string
  topics: GenerationTopic[]
  /** The editor's mark per question, sent so the AI knows what "default" means. */
  defaultMark: string
  /** How many more questions the test can take. */
  room: number
  onGenerated: (result: Generated) => void
}) {
  const t = useTranslations('tests.lecturer.generate')
  const tc = useTranslations('common')
  const id = useId()
  const [open, setOpen] = useState(false)
  const [source, setSource] = useState<'notes' | 'paper'>(topics.length > 0 ? 'notes' : 'paper')
  const [picked, setPicked] = useState<string[]>([])
  const [files, setFiles] = useState<File[]>([])
  const [count, setCount] = useState(String(GENERATE_COUNT_DEFAULT))
  const [mix, setMix] = useState<GenerateMix>('both')
  const [instructions, setInstructions] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const countNumber = Number(count)
  const countOk = Number.isInteger(countNumber) && countNumber >= 1 && countNumber <= GENERATE_COUNT_MAX
  const ready = !pending && room > 0 && (source === 'notes' ? picked.length > 0 && countOk : files.length > 0)

  function toggle(itemId: string) {
    setPicked((p) => (p.includes(itemId) ? p.filter((x) => x !== itemId) : p.length < GENERATE_NOTES_MAX ? [...p, itemId] : p))
  }

  function chooseFiles(list: FileList | null) {
    setError(null)
    const chosen = Array.from(list ?? [])
    if (chosen.length > GENERATE_UPLOADS_MAX) return setError(t('errorTooManyFiles', { max: GENERATE_UPLOADS_MAX }))
    if (chosen.some((f) => f.size > GENERATE_IMAGE_MAX_BYTES)) return setError(t('errorFileTooLarge'))
    setFiles(chosen)
  }

  async function generate() {
    setError(null)
    setPending(true)
    const form = new FormData()
    form.set('courseId', courseId)
    form.set('source', source)
    form.set('count', String(Math.min(source === 'notes' ? countNumber : GENERATE_COUNT_MAX, room)))
    form.set('mix', mix)
    form.set('defaultMark', defaultMark)
    form.set('instructions', instructions.trim())
    if (source === 'notes') for (const p of picked) form.append('resourceId', p)
    else for (const f of files) form.append('file', f)
    const result = await requestQuestions(form)
    setPending(false)
    if (!result) return setError(t('errorNetwork'))
    if (!result.ok) {
      const reason = typeof result.details?.reason === 'string' ? REASONS[result.details.reason] : undefined
      return setError(reason ? t(reason) : t('errorFailed'))
    }
    onGenerated(result.data)
    setOpen(false)
    setPicked([])
    setFiles([])
    if (fileInput.current) fileInput.current.value = ''
  }

  return (
    <>
      <Button type="button" variant="outline" disabled={room <= 0} onClick={() => setOpen(true)}>
        <Sparkles aria-hidden="true" data-icon="inline-start" />
        {t('open')}
      </Button>
      <Dialog open={open} onOpenChange={(o) => !pending && setOpen(o)}>
        <DialogContent closeLabel={tc('close')} className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{t('title')}</DialogTitle>
            <DialogDescription>{t('description')}</DialogDescription>
          </DialogHeader>

          <div role="radiogroup" aria-label={t('source')} className="grid grid-cols-2 gap-2">
            {(['notes', 'paper'] as const).map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={source === s}
                disabled={pending}
                onClick={() => {
                  setSource(s)
                  setError(null)
                }}
                className={cn(
                  'flex items-start gap-2.5 rounded-xl border p-3 text-left transition-colors',
                  source === s ? 'border-primary bg-primary/5 ring-2 ring-primary/30' : 'hover:bg-muted/60',
                )}
              >
                {s === 'notes' ? (
                  <NotebookText aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                ) : (
                  <FileQuestion aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                )}
                <span className="flex flex-col gap-0.5">
                  <span className="font-medium">{s === 'notes' ? t('fromNotes') : t('fromPaper')}</span>
                  <span className="text-xs text-muted-foreground">{s === 'notes' ? t('fromNotesHint') : t('fromPaperHint')}</span>
                </span>
              </button>
            ))}
          </div>

          {source === 'notes' ? (
            <FieldSet>
              <FieldLegend variant="label">{t('pickNotes', { max: GENERATE_NOTES_MAX })}</FieldLegend>
              {topics.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t('noNotes')}</p>
              ) : (
                <div className="flex max-h-60 flex-col gap-3 overflow-y-auto rounded-xl border p-3">
                  {topics.map((topic) => (
                    <div key={topic.id} className="flex flex-col gap-1.5">
                      <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{topic.title}</p>
                      {topic.items.map((item) => (
                        <label key={item.id} className="flex items-center gap-2.5 text-sm">
                          <input
                            type="checkbox"
                            className="size-4 accent-primary"
                            checked={picked.includes(item.id)}
                            disabled={pending || (!picked.includes(item.id) && picked.length >= GENERATE_NOTES_MAX)}
                            onChange={() => toggle(item.id)}
                          />
                          <span className="min-w-0 truncate">{item.title}</span>
                          {item.kind === 'file' && <span className="text-xs text-muted-foreground">{t('fileTag')}</span>}
                        </label>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </FieldSet>
          ) : (
            <Field>
              <FieldLabel htmlFor={`${id}-files`}>{t('uploadLabel')}</FieldLabel>
              <div className="flex flex-wrap items-center gap-3">
                <Button type="button" variant="outline" disabled={pending} onClick={() => fileInput.current?.click()}>
                  <Upload aria-hidden="true" data-icon="inline-start" />
                  {t('chooseFiles')}
                </Button>
                <span className="text-sm text-muted-foreground">
                  {files.length === 0 ? t('noFiles') : files.map((f) => f.name).join(', ')}
                </span>
              </div>
              <input
                ref={fileInput}
                id={`${id}-files`}
                type="file"
                multiple
                accept={ACCEPT}
                className="sr-only"
                onChange={(e) => chooseFiles(e.target.files)}
              />
              <FieldDescription>{t('uploadHint', { max: GENERATE_UPLOADS_MAX })}</FieldDescription>
            </Field>
          )}

          {source === 'notes' && (
            <div className="grid grid-cols-2 gap-4">
              <Field data-invalid={!countOk || undefined}>
                <FieldLabel htmlFor={`${id}-count`}>{t('count')}</FieldLabel>
                <Input
                  id={`${id}-count`}
                  inputMode="numeric"
                  className="font-mono"
                  value={count}
                  aria-invalid={!countOk || undefined}
                  disabled={pending}
                  onChange={(e) => setCount(e.target.value.trim())}
                />
                <FieldDescription>{t('countHint', { max: GENERATE_COUNT_MAX })}</FieldDescription>
              </Field>
              <Field>
                <FieldLabel htmlFor={`${id}-mix`}>{t('mix')}</FieldLabel>
                <NativeSelect id={`${id}-mix`} value={mix} disabled={pending} onChange={(e) => setMix(e.target.value as GenerateMix)}>
                  <option value="both">{t('mixBoth')}</option>
                  <option value="mcq">{t('mixMcq')}</option>
                  <option value="short">{t('mixShort')}</option>
                </NativeSelect>
              </Field>
            </div>
          )}

          <Field>
            <FieldLabel htmlFor={`${id}-instructions`}>{t('instructions')}</FieldLabel>
            <textarea
              id={`${id}-instructions`}
              rows={3}
              className={TEXTAREA}
              maxLength={GENERATE_INSTRUCTIONS_MAX}
              value={instructions}
              disabled={pending}
              placeholder={source === 'notes' ? t('instructionsPlaceholderNotes') : t('instructionsPlaceholderPaper')}
              onChange={(e) => setInstructions(e.target.value)}
            />
          </Field>

          {error && <FieldError>{error}</FieldError>}
          {pending && (
            <p role="status" className="text-sm text-muted-foreground">
              {t('working')}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="ghost" disabled={pending} onClick={() => setOpen(false)}>
              {t('cancel')}
            </Button>
            <Button type="button" disabled={!ready} onClick={generate}>
              {pending ? <Spinner data-icon="inline-start" /> : <Sparkles aria-hidden="true" data-icon="inline-start" />}
              {pending ? t('generating') : t('generate')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
