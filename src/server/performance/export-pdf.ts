import { createTranslator } from 'next-intl'
import { formatDecimal } from '@/lib/number-format'
import type { Locale } from '@/server/core/context'
import en from '../../../messages/en.json'
import fr from '../../../messages/fr.json'
import { prepareCaExport, type CaExportData } from './export'
import type { ExportField, ExportFieldKind, ExportOptions } from './export-options'
import type { CaSettings } from './rules'
import type { StudentCa } from './service'

const messages = { en, fr } as const

export const PDF_MIME = 'application/pdf'

const A4 = { short: 595.28, long: 841.89 }
const MARGIN = 36
const FONT_SIZE = 8
const LINE_HEIGHT = 10
const PADDING = 4

/** Names and notes wrap from this width; every other cell is always printed on one line. */
const WRAP_WIDTH: Partial<Record<ExportFieldKind, number>> = { name: 110, note: 130 }
/** A longer word in a heading is broken rather than widening its column. */
const MAX_HEADING_WORD = 60

/** Adobe's Helvetica and Helvetica-Bold widths for characters 32 to 126, in 1/1000 of the size. */
const REGULAR_WIDTHS = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556,
  556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556,
  556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
]
const BOLD_WIDTHS = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556,
  556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611,
  611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
]

type PdfPage = { width: number; height: number; ops: string[] }

const num = (value: number) => value.toFixed(2)
const ink = '0.06 0.11 0.19'
const muted = '0.39 0.45 0.54'
const headingFill = '0.89 0.91 0.94'
const stripe = '0.97 0.98 0.99'
const border = '0.86 0.89 0.92'

const REPLACEMENTS: Record<string, string> = {
  '—': '-',
  '–': '-',
  '’': "'",
  '‘': "'",
  '“': '"',
  '”': '"',
  // Their WinAnsi codes, which Latin-1 doesn't share.
  œ: '\x9c',
  Œ: '\x8c',
}

/** WinAnsi is what the standard PDF fonts use; anything outside it is replaced. Call it once per text. */
function toWinAnsi(value: string): string {
  return Array.from(value)
    .map((char) => {
      const replacement = REPLACEMENTS[char]
      if (replacement !== undefined) return replacement
      const code = char.codePointAt(0) ?? 0
      return (code > 31 && code < 127) || (code > 160 && code <= 255) ? char : ' '
    })
    .join('')
}

function pdfText(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')
}

function textWidth(text: string, bold: boolean, size: number): number {
  const widths = bold ? BOLD_WIDTHS : REGULAR_WIDTHS
  // An accented letter is as wide as its base letter; anything else counts as the widest.
  const units = Array.from(text).reduce((sum, char) => sum + (widths[char.normalize('NFD').charCodeAt(0) - 32] ?? 1000), 0)
  return (units * size) / 1000
}

/** Splits between words, and inside a word only when it is wider than the line. */
function wrap(text: string, width: number, bold: boolean, size: number): string[] {
  const fits = (value: string) => textWidth(value, bold, size) <= width + 0.01
  const lines: string[] = []
  let current = ''
  for (const word of text.split(' ').filter(Boolean)) {
    const joined = current ? `${current} ${word}` : word
    if (fits(joined)) {
      current = joined
      continue
    }
    if (current) lines.push(current)
    current = ''
    for (const char of word) {
      if (current && !fits(current + char)) {
        lines.push(current)
        current = ''
      }
      current += char
    }
  }
  return [...lines, current]
}

function fillRect(page: PdfPage, x: number, top: number, width: number, height: number, color: string) {
  page.ops.push(`${color} rg ${num(x)} ${num(page.height - top - height)} ${num(width)} ${num(height)} re f`)
}

function strokeRect(page: PdfPage, x: number, top: number, width: number, height: number) {
  page.ops.push(`${border} RG 0.4 w ${num(x)} ${num(page.height - top - height)} ${num(width)} ${num(height)} re S`)
}

function line(page: PdfPage, x1: number, top1: number, x2: number, top2: number, color: string, width: number) {
  page.ops.push(
    `${color} RG ${num(width)} w ${num(x1)} ${num(page.height - top1)} m ${num(x2)} ${num(page.height - top2)} l S`,
  )
}

function drawText(page: PdfPage, x: number, top: number, value: string, bold: boolean, size: number, color = ink) {
  const font = bold ? 'F2' : 'F1'
  page.ops.push(`${color} rg BT /${font} ${num(size)} Tf ${num(x)} ${num(page.height - top - size)} Td (${pdfText(value)}) Tj ET`)
}

/** A tiny PDF 1.4 writer: standard fonts, no binary assets and no runtime dependency. */
function serializePdf(pages: PdfPage[]): Buffer {
  const objects: string[] = []
  objects[0] = '<< /Type /Catalog /Pages 2 0 R >>'
  objects[1] = `<< /Type /Pages /Kids [${pages.map((_, i) => `${5 + i * 2} 0 R`).join(' ')}] /Count ${pages.length} >>`
  objects[2] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'
  objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'

  pages.forEach((page, index) => {
    const pageId = 5 + index * 2
    const contentId = pageId + 1
    objects[pageId - 1] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(page.width)} ${num(page.height)}] ` +
      `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>`
    const content = page.ops.join('\n')
    objects[contentId - 1] = `<< /Length ${Buffer.byteLength(content, 'latin1')} >>\nstream\n${content}\nendstream`
  })

  let out = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'
  const offsets = [0]
  for (let id = 1; id <= objects.length; id++) {
    offsets[id] = Buffer.byteLength(out, 'latin1')
    out += `${id} 0 obj\n${objects[id - 1]}\nendobj\n`
  }
  const xref = Buffer.byteLength(out, 'latin1')
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (let id = 1; id <= objects.length; id++) out += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`
  return Buffer.from(out, 'latin1')
}

/** The narrowest a column can be with its matricules and numbers whole. */
function minColumnWidth(kind: ExportFieldKind, heading: string, cells: string[]): number {
  const longest = (texts: string[], bold: boolean) => Math.max(0, ...texts.map((text) => textWidth(text, bold, FONT_SIZE)))
  const headingWord = Math.min(MAX_HEADING_WORD, longest(heading.split(' '), true))
  return Math.max(WRAP_WIDTH[kind] ?? longest(cells, false), headingWord) + PADDING * 2
}

/** The columns of each sheet: those that don't fit go to another one, with the matricule and name again. */
function splitColumns(fields: ExportField[], widths: number[], usable: number): number[][] {
  const isIdentity = (index: number) => fields[index].kind === 'matricule' || fields[index].kind === 'name'
  const all = fields.map((_, index) => index)
  const identity = all.filter(isIdentity)
  const free = usable - identity.reduce((sum, index) => sum + widths[index], 0)
  const sheets = [[...identity]]
  let room = free
  for (const index of all.filter((i) => !isIdentity(i))) {
    if (widths[index] > room && sheets[sheets.length - 1].length > identity.length) {
      sheets.push([...identity])
      room = free
    }
    sheets[sheets.length - 1].push(index)
    room -= widths[index]
  }
  return sheets
}

function cellText(data: CaExportData, locale: Locale, row: StudentCa, field: ExportField): string {
  const value = data.valueOf(row, field)
  if (value === null) return '-'
  if (typeof value === 'number' && field.kind !== 'rank' && field.kind !== 'missing') return formatDecimal(value, locale)
  return String(value)
}

/**
 * The same chosen columns as the workbook, laid out as a printable report. Landscape when there
 * are many columns, a second set of pages when they still don't fit, headings repeated on each
 * page, and standard fonts so nothing has to be shipped with the app. The content streams are plain text, so the report stays searchable.
 */
export async function buildCaPdf(input: {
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
  const t = createTranslator({ locale, messages: messages[locale], namespace: 'performance.export' })
  const headings = data.fields.map((field) => toWinAnsi(data.labels.get(field.id) ?? field.id))
  const cells = data.rows.map((row) => data.fields.map((field) => toWinAnsi(cellText(data, locale, row, field))))
  const minWidths = data.fields.map((field, i) => minColumnWidth(field.kind, headings[i], cells.map((row) => row[i])))
  const landscape = data.fields.length > 7 || minWidths.reduce((sum, w) => sum + w, 0) > A4.short - MARGIN * 2
  const width = landscape ? A4.long : A4.short
  const height = landscape ? A4.short : A4.long
  const usable = width - MARGIN * 2
  const bottom = height - MARGIN - 16
  const pages: PdfPage[] = []
  const newPage = () => {
    const page: PdfPage = { width, height, ops: [] }
    pages.push(page)
    return page
  }

  let page = newPage()
  let top = MARGIN
  for (const { text, style } of data.headerLines) {
    const size = style === 'title' ? 18 : style === 'subtitle' ? 11 : 9
    const bold = style === 'title'
    for (const part of wrap(toWinAnsi(text), usable, bold, size)) {
      drawText(page, MARGIN, top, part, bold, size, style === 'meta' ? muted : ink)
      top += size + 3
    }
    top += 5
  }
  if (data.headerLines.length > 0) {
    top += 4
    line(page, MARGIN, top, MARGIN + usable, top, border, 0.75)
    top += 12
  }

  splitColumns(data.fields, minWidths, usable).forEach((columns, sheet) => {
    const scale = Math.max(1, usable / columns.reduce((sum, i) => sum + minWidths[i], 0))
    const widths = columns.map((i) => minWidths[i] * scale)
    const layOut = (texts: string[], bold: boolean) => {
      const lines = columns.map((i, column) => wrap(texts[i], widths[column] - PADDING * 2, bold, FONT_SIZE))
      return { lines, bold, height: Math.max(...lines.map((l) => l.length)) * LINE_HEIGHT + PADDING * 2 }
    }
    const drawRow = (row: ReturnType<typeof layOut>, fill: string | null) => {
      if (fill) fillRect(page, MARGIN, top, usable, row.height, fill)
      strokeRect(page, MARGIN, top, usable, row.height)
      let x = MARGIN + PADDING
      row.lines.forEach((lines, column) => {
        lines.forEach((text, n) => drawText(page, x, top + PADDING + n * LINE_HEIGHT, text, row.bold, FONT_SIZE))
        x += widths[column]
      })
      top += row.height
    }
    const headingRow = layOut(headings, true)
    const startPage = () => {
      page = newPage()
      top = MARGIN
      drawRow(headingRow, headingFill)
    }

    if (sheet === 0) drawRow(headingRow, headingFill)
    else startPage()
    cells.forEach((texts, index) => {
      const row = layOut(texts, false)
      if (top + row.height > bottom) startPage()
      drawRow(row, index % 2 === 1 ? stripe : null)
    })
  })

  pages.forEach((current, index) => {
    const footer = toWinAnsi(t('page', { page: String(index + 1) }))
    const x = (current.width - textWidth(footer, false, 8)) / 2
    drawText(current, x, current.height - MARGIN / 2 - 8, footer, false, 8, muted)
  })
  return serializePdf(pages)
}
