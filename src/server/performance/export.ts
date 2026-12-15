import ExcelJS from 'exceljs'
import { createTranslator } from 'next-intl'
import { formatDecimal } from '@/lib/number-format'
import type { Locale } from '@/server/core/context'
import en from '../../../messages/en.json'
import fr from '../../../messages/fr.json'
import {
  availableExportFields,
  defaultExportOptions,
  exportFieldMessage,
  type ExportField,
  type ExportFieldKind,
  type ExportFormat,
  type ExportOptions,
} from './export-options'
import type { CaSettings } from './rules'
import type { StudentCa } from './service'

const messages = { en, fr } as const

export const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

const NUMBER_FORMAT = '0.00'
const INTEGER_FORMAT = '0'
const LABEL_MAX = 60

/** `next-intl` types every key; the message helper deliberately passes dynamic field keys. */
type Translate = (key: string, values?: Record<string, string | number>) => string

function translatorFor(locale: Locale): Translate {
  const t = createTranslator({ locale, messages: messages[locale], namespace: 'performance.export' })
  return (key, values) => t(key as never, values as never)
}

export type ExportHeaderLine = { text: string; style: 'title' | 'subtitle' | 'meta' }

/** Everything the Excel and PDF writers need, in one validated, localized shape. */
export type CaExportData = {
  fields: ExportField[]
  rows: StudentCa[]
  labels: Map<string, string>
  headerLines: ExportHeaderLine[]
  valueOf: (row: StudentCa, field: ExportField) => string | number | null
  isNumber: (field: ExportField) => boolean
}

const SCORE_FIELDS: ExportFieldKind[] = ['attendance', 'assignments', 'participation', 'tests']
const NUMBER_FIELDS: ExportFieldKind[] = [...SCORE_FIELDS, 'soFar', 'total', 'missing', 'rank']

/**
 * Applies the lecturer's choices to live CA rows: unknown and stale fields are gone, rows are in
 * matricule order then name, and all text (headings, notes, header block) is localized.
 */
export function prepareCaExport(input: {
  settings: CaSettings
  rows: StudentCa[]
  options?: ExportOptions
  locale: Locale
  courseLabel: string
  at?: Date
  timeZone?: string
}): CaExportData {
  const { settings, rows, locale, courseLabel } = input
  const options = input.options ?? defaultExportOptions(settings)
  const t = translatorFor(locale)
  const available = availableExportFields(settings)
  const chosen = available.filter((f) => options.fields.includes(f.id))
  const fields = chosen.length > 0 ? chosen : available.filter((f) => defaultExportOptions(settings).fields.includes(f.id))
  const list = new Intl.ListFormat(locale, { type: 'conjunction' })

  const noteOf = (result: StudentCa['result']): string | null => {
    if (result.notAssessed) return t('notAssessedNote')
    if (!result.scaled) return null
    const parts = result.components
      .filter((c) => c.status === 'not_applicable')
      .map((c) => (c.name === undefined ? t(`notApplicable.${c.key}`) : t('notApplicableGroup', { name: c.name })))
    return t('scaledNote', { parts: list.format(parts) })
  }

  const labels = new Map(
    fields.map((field) => {
      const message = exportFieldMessage(field)
      const values = { ...message.values }
      if (values.points !== undefined) values.points = formatDecimal(Number(values.points), locale)
      return [field.id, t(message.key, values)]
    }),
  )

  const headerLines: ExportHeaderLine[] = []
  if (options.header.title.trim()) headerLines.push({ text: options.header.title, style: 'title' })
  if (options.header.subtitle.trim()) headerLines.push({ text: options.header.subtitle, style: 'subtitle' })
  if (options.header.includeCourse) headerLines.push({ text: t('headerCourse', { course: courseLabel }), style: 'meta' })
  if (options.header.includeDate) {
    const date = new Intl.DateTimeFormat(locale, {
      dateStyle: 'medium',
      timeZone: input.timeZone ?? 'UTC',
    }).format(input.at ?? new Date())
    headerLines.push({ text: t('headerDate', { date }), style: 'meta' })
  }

  const collator = new Intl.Collator(locale, { numeric: true })
  // Students still without a matricule go last, by name.
  const sorted = [...rows].sort(
    (a, b) =>
      Number(a.matricule === null) - Number(b.matricule === null) ||
      collator.compare(a.matricule ?? '', b.matricule ?? '') ||
      collator.compare(a.name, b.name),
  )

  return {
    fields,
    rows: sorted,
    labels,
    headerLines,
    isNumber: (field) => NUMBER_FIELDS.includes(field.kind),
    valueOf: (row, field) => {
      switch (field.kind) {
        case 'matricule':
          return row.matricule
        case 'name':
          return row.name
        case 'rank':
          return row.rank
        case 'soFar':
          return row.result.soFar
        case 'total':
          return row.result.final
        case 'missing':
          return row.missingWork
        case 'slipping':
          return row.slipping ? t('slipping') : ''
        case 'note':
          return noteOf(row.result)
        default: {
          const part = row.result.components.find((c) => c.id === field.id)
          return part?.status === 'not_applicable' ? null : (part?.score ?? 0)
        }
      }
    },
  }
}

function columnWidth(field: ExportField): number {
  switch (field.kind) {
    case 'matricule':
      return 16
    case 'name':
      return 32
    case 'note':
      return 40
    case 'slipping':
      return 16
    case 'missing':
    case 'rank':
      return 12
    default:
      return 20
  }
}

function columnFormat(field: ExportField): string | undefined {
  if (!NUMBER_FIELDS.includes(field.kind)) return undefined
  return field.kind === 'missing' || field.kind === 'rank' ? INTEGER_FORMAT : NUMBER_FORMAT
}

/**
 * The lecturer's CA columns as an .xlsx. With no options this is exactly the old one-click sheet:
 * Matricule, Name, each component with points, the final CA and a note. Scores are real numbers
 * written exactly as `computeCa` gave them; rows are in matricule order, then name. A part the
 * class hasn't started is 0; one that doesn't apply to the student is empty, with the note
 * explaining the scaled final.
 */
export async function buildCaWorkbook(input: {
  settings: CaSettings
  rows: StudentCa[]
  locale: Locale
  courseLabel: string
  options?: ExportOptions
  at?: Date
  timeZone?: string
}): Promise<Buffer> {
  const { settings, rows, locale, courseLabel, options, at, timeZone } = input
  const data = prepareCaExport({ settings, rows, locale, courseLabel, options, at, timeZone })

  const workbook = new ExcelJS.Workbook()
  workbook.title = courseLabel
  const sheet = workbook.addWorksheet('CA', { views: [{ state: 'frozen', ySplit: 1 }] })
  sheet.columns = data.fields.map((field) => ({
    header: data.labels.get(field.id) ?? field.id,
    key: field.id,
    width: columnWidth(field),
    style: columnFormat(field) ? { numFmt: columnFormat(field)! } : undefined,
  }))

  const headerRows = data.headerLines.length
  const tableHeader = headerRows + 1
  if (headerRows > 0) {
    sheet.spliceRows(1, 0, ...data.headerLines.map((line) => [line.text]))
    data.headerLines.forEach((line, index) => {
      const row = sheet.getRow(index + 1)
      row.height = line.style === 'title' ? 26 : 18
      const cell = row.getCell(1)
      cell.font = {
        bold: line.style === 'title',
        size: line.style === 'title' ? 14 : line.style === 'subtitle' ? 11 : 10,
        color: { argb: line.style === 'meta' ? 'FF666666' : 'FF000000' },
      }
      if (data.fields.length > 1) sheet.mergeCells(index + 1, 1, index + 1, data.fields.length)
    })
    sheet.views = [{ state: 'frozen', ySplit: tableHeader }]
  }
  sheet.getRow(tableHeader).font = { bold: true }

  for (const row of data.rows) {
    const values: Record<string, string | number | null> = {}
    for (const field of data.fields) values[field.id] = data.valueOf(row, field)
    sheet.addRow(values)
  }
  return Buffer.from(await workbook.xlsx.writeBuffer())
}

/** `CA-<label>-<YYYY-MM-DD in timeZone>.<format>`, safe as a file name on every OS. */
export function exportFileName(
  courseLabel: string,
  at: Date,
  timeZone: string,
  format: ExportFormat = 'xlsx',
): string {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(at)
  const safe = courseLabel
    // Path separators, Windows-reserved characters, control characters and whitespace runs.
    .replace(/[\\/:*?"<>|\u0000-\u001f\u007f\s]+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '')
  const label = Array.from(safe).slice(0, LABEL_MAX).join('').replace(/[-.]+$/, '') || 'course'
  return `CA-${label}-${day}.${format}`
}
