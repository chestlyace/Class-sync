import { createTranslator } from 'next-intl'
import { formatDecimal } from '@/lib/number-format'
import type { Locale } from '@/server/core/context'
import en from '../../../messages/en.json'
import fr from '../../../messages/fr.json'
import { prepareCaExport, type CaExportData } from './export'
import type { ExportOptions } from './export-options'
import type { CaSettings } from './rules'
import type { StudentCa } from './service'

const messages = { en, fr } as const

export const PDF_MIME = 'application/pdf'

const MARGIN = 36
const FONT_SIZE = 8
const ROW_HEIGHT = 18
const GAP = 4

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
}

/** WinAnsi is what the standard PDF fonts use; anything outside it is replaced. */
function normalizeText(value: string): string {
  return Array.from(value)
    .map((char) => {
      const replacement = REPLACEMENTS[char]
      if (replacement !== undefined) return replacement
      const code = char.codePointAt(0) ?? 0
      return code > 31 && code <= 255 ? char : ' '
    })
    .join('')
}

/** Escape only at the point of writing, so `fit` never double-escapes a label. */
function pdfText(value: string): string {
  return normalizeText(value)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
}

function fit(value: string, width: number, size: number): string {
  const chars = normalizeText(value)
  const max = Math.max(3, Math.floor((width - 8) / (size * 0.52)))
  return chars.length <= max ? chars : `${chars.slice(0, max - 3)}...`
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

function columnWeight(field: CaExportData['fields'][number]): number {
  switch (field.kind) {
    case 'name':
      return 2.4
    case 'matricule':
      return 1.2
    case 'note':
      return 3
    case 'slipping':
      return 1.1
    case 'missing':
    case 'rank':
      return 0.8
    case 'total':
      return 1.2
    default:
      return 1.4
  }
}

function columnWidths(data: CaExportData, usable: number): number[] {
  const weights = data.fields.map(columnWeight)
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  return weights.map((weight) => ((usable - GAP * (data.fields.length - 1)) * weight) / total)
}

function cellText(data: CaExportData, locale: Locale, row: StudentCa, field: CaExportData['fields'][number]): string {
  const value = data.valueOf(row, field)
  if (value === null) return '-'
  if (typeof value === 'number' && field.kind !== 'rank' && field.kind !== 'missing') return formatDecimal(value, locale)
  return String(value)
}

/**
 * The same chosen columns as the workbook, laid out as a printable report. Landscape when there
 * are many columns, headings repeated on each page, and standard fonts so nothing has to be shipped
 * with the app. The content streams are plain text, so the report stays searchable.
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
  const landscape = data.fields.length > 7
  const width = landscape ? 841.89 : 595.28
  const height = landscape ? 595.28 : 841.89
  const usable = width - MARGIN * 2
  const widths = columnWidths(data, usable)
  const xOf = (index: number) => MARGIN + widths.slice(0, index).reduce((sum, w) => sum + w + GAP, 0)
  const pages: PdfPage[] = []
  const newPage = () => {
    const page: PdfPage = { width, height, ops: [] }
    pages.push(page)
    return page
  }

  let page = newPage()
  let top = MARGIN
  for (const line of data.headerLines) {
    const size = line.style === 'title' ? 18 : line.style === 'subtitle' ? 11 : 9
    drawText(page, MARGIN, top, fit(line.text, usable, size), line.style === 'meta', size, line.style === 'meta' ? muted : ink)
    top += size + 8
  }
  if (data.headerLines.length > 0) {
    top += 4
    line(page, MARGIN, top, MARGIN + usable, top, border, 0.75)
    top += 12
  }

  const drawHeadings = (current: PdfPage, start: number) => {
    fillRect(current, MARGIN, start, usable, ROW_HEIGHT, headingFill)
    data.fields.forEach((field, index) => {
      drawText(current, xOf(index) + 4, start + 4, fit(data.labels.get(field.id) ?? field.id, widths[index], FONT_SIZE), true, FONT_SIZE)
    })
    strokeRect(current, MARGIN, start, usable, ROW_HEIGHT)
    return start + ROW_HEIGHT
  }

  top = drawHeadings(page, top)
  const bottom = height - MARGIN - 16
  data.rows.forEach((row, index) => {
    const cells = data.fields.map((field) => cellText(data, locale, row, field))
    if (top + ROW_HEIGHT > bottom) {
      page = newPage()
      top = drawHeadings(page, MARGIN)
    }
    if (index % 2 === 1) fillRect(page, MARGIN, top, usable, ROW_HEIGHT, stripe)
    strokeRect(page, MARGIN, top, usable, ROW_HEIGHT)
    cells.forEach((cell, column) => {
      drawText(page, xOf(column) + 4, top + 4, fit(cell, widths[column], FONT_SIZE), false, FONT_SIZE)
    })
    top += ROW_HEIGHT
  })

  pages.forEach((current, index) => {
    const footer = fit(t('page', { page: String(index + 1) }), usable, 8)
    drawText(current, (current.width - footer.length * 4) / 2, current.height - MARGIN / 2 - 8, footer, false, 8, muted)
  })
  return serializePdf(pages)
}
