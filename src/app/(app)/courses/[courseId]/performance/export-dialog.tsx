'use client'

import { SlidersHorizontal } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useRef, useState, type MouseEvent } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { formatDecimal } from '@/lib/number-format'
import { claimClick } from '@/lib/idempotent-click'
import {
  availableExportFields,
  defaultExportFields,
  exportFieldMessage,
  exportSearchParams,
  EXPORT_TEXT_LIMITS,
  type ExportFormat,
  type ExportOptions,
} from '@/server/performance/export-options'
import type { CaSettings } from '@/server/performance/rules'

type Translate = (key: string, values?: Record<string, string>) => string

/**
 * The quick Export button stays a one-click download. This dialog is the opt-in path: choose
 * Excel/PDF, the columns to include and an optional heading block, then download from the same
 * owner-only route with the choices in its query string.
 */
export function ExportDialog({
  courseId,
  courseLabel,
  settings,
}: {
  courseId: string
  courseLabel: string
  settings: CaSettings
}) {
  const tDialog = useTranslations('performance.exportDialog')
  const rawT = useTranslations('performance.export')
  const locale = useLocale()
  const t: Translate = (key, values) => rawT(key as never, values as never)
  const fields = availableExportFields(settings)
  const defaults = defaultExportFields(settings)

  const [open, setOpen] = useState(false)
  const [format, setFormat] = useState<ExportFormat>('xlsx')
  const [selected, setSelected] = useState<string[]>(defaults)
  const [title, setTitle] = useState('')
  const [subtitle, setSubtitle] = useState('')
  const [includeCourse, setIncludeCourse] = useState(true)
  const [includeDate, setIncludeDate] = useState(true)
  const gate = useRef({ until: 0 })

  const labelOf = (field: (typeof fields)[number]) => {
    const message = exportFieldMessage(field)
    const values = { ...message.values }
    if (values.points !== undefined) values.points = formatDecimal(Number(values.points), locale)
    return t(message.key, values)
  }

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return fields.filter((f) => next.has(f.id)).map((f) => f.id)
    })
  }

  const options: ExportOptions = {
    format,
    fields: selected,
    header: { title, subtitle, includeCourse, includeDate },
  }
  const href = `/courses/${encodeURIComponent(courseId)}/performance/export?${exportSearchParams(options).toString()}`
  const formatLabel = format === 'pdf' ? tDialog('formats.pdf') : tDialog('formats.xlsx')

  function handleDownload(event: MouseEvent<HTMLAnchorElement>) {
    if (selected.length === 0 || !claimClick(event, Date.now(), gate.current)) {
      event.preventDefault()
      return
    }
    setOpen(false)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline">
          <SlidersHorizontal aria-hidden="true" data-icon="inline-start" />
          {tDialog('customize')}
        </Button>
      </DialogTrigger>
      <DialogContent closeLabel={tDialog('cancel')}>
        <DialogHeader>
          <DialogTitle>{tDialog('title')}</DialogTitle>
          <DialogDescription>{tDialog('description')}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <label htmlFor="ca-export-format" className="text-sm font-medium">
              {tDialog('format')}
            </label>
            <NativeSelect id="ca-export-format" value={format} onChange={(event) => setFormat(event.target.value as ExportFormat)}>
              <option value="xlsx">{tDialog('formats.xlsx')}</option>
              <option value="pdf">{tDialog('formats.pdf')}</option>
            </NativeSelect>
          </div>

          <fieldset className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <legend className="text-sm font-medium">{tDialog('fields')}</legend>
              <div className="flex gap-1">
                <Button type="button" variant="ghost" size="xs" onClick={() => setSelected(fields.map((f) => f.id))}>
                  {tDialog('selectAll')}
                </Button>
                <Button type="button" variant="ghost" size="xs" onClick={() => setSelected(defaults)}>
                  {tDialog('restoreDefaults')}
                </Button>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">{tDialog('fieldsHint')}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {fields.map((field) => (
                <label
                  key={field.id}
                  className="flex items-start gap-2 rounded-lg border px-3 py-2 text-sm leading-snug has-[:checked]:border-primary/40 has-[:checked]:bg-primary/5"
                >
                  <input
                    type="checkbox"
                    checked={selected.includes(field.id)}
                    onChange={() => toggle(field.id)}
                    className="mt-0.5 size-4 shrink-0 accent-primary"
                  />
                  <span>{labelOf(field)}</span>
                </label>
              ))}
            </div>
            {selected.length === 0 && (
              <p role="alert" className="text-sm text-destructive">
                {tDialog('needField')}
              </p>
            )}
          </fieldset>

          <fieldset className="flex flex-col gap-3">
            <legend className="text-sm font-medium">{tDialog('header')}</legend>
            <p className="text-xs text-muted-foreground">{tDialog('headerHint')}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <label htmlFor="ca-export-title" className="text-sm">
                  {tDialog('documentTitle')}
                </label>
                <Input
                  id="ca-export-title"
                  value={title}
                  maxLength={EXPORT_TEXT_LIMITS.title}
                  placeholder={tDialog('titlePlaceholder')}
                  onChange={(event) => setTitle(event.target.value)}
                />
              </div>
              <div className="flex flex-col gap-2">
                <label htmlFor="ca-export-subtitle" className="text-sm">
                  {tDialog('subtitle')}
                </label>
                <Input
                  id="ca-export-subtitle"
                  value={subtitle}
                  maxLength={EXPORT_TEXT_LIMITS.subtitle}
                  placeholder={tDialog('subtitlePlaceholder')}
                  onChange={(event) => setSubtitle(event.target.value)}
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={includeCourse}
                onChange={(event) => setIncludeCourse(event.target.checked)}
                className="size-4 accent-primary"
              />
              <span>{tDialog('includeCourse')} · {courseLabel}</span>
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={includeDate}
                onChange={(event) => setIncludeDate(event.target.checked)}
                className="size-4 accent-primary"
              />
              <span>{tDialog('includeDate')}</span>
            </label>
          </fieldset>
        </div>

        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline">
              {tDialog('cancel')}
            </Button>
          </DialogClose>
          {selected.length === 0 ? (
            <Button type="button" disabled>
              {tDialog('download', { format: formatLabel })}
            </Button>
          ) : (
            <Button asChild>
              <a href={href} download onClick={handleDownload}>
                {tDialog('download', { format: formatLabel })}
              </a>
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
