import type { CaSettings } from './rules'

export type ExportFormat = 'xlsx' | 'pdf'

/**
 * A column the lecturer can export. Fixed fields keep their id; a named CA uses `tests:<group id>`
 * so more than one test column can be selected. `points` is only a display hint: hiding a column
 * never changes how the CA was computed.
 */
export type ExportFieldKind =
  | 'matricule'
  | 'name'
  | 'rank'
  | 'attendance'
  | 'assignments'
  | 'participation'
  | 'tests'
  | 'soFar'
  | 'total'
  | 'missing'
  | 'slipping'
  | 'note'

export type ExportField = {
  id: string
  kind: ExportFieldKind
  points?: number
  name?: string
}

export type ExportHeader = {
  title: string
  subtitle: string
  includeCourse: boolean
  includeDate: boolean
}

export type ExportOptions = {
  format: ExportFormat
  fields: string[]
  header: ExportHeader
}

export const EXPORT_TEXT_LIMITS = { title: 120, subtitle: 160 } as const

const FIXED_FIELDS: ExportField[] = [
  { id: 'matricule', kind: 'matricule' },
  { id: 'name', kind: 'name' },
  { id: 'rank', kind: 'rank' },
]

const resultFields = (total: number): ExportField[] => [
  { id: 'soFar', kind: 'soFar' },
  { id: 'total', kind: 'total', points: total },
  { id: 'missing', kind: 'missing' },
  { id: 'slipping', kind: 'slipping' },
  { id: 'note', kind: 'note' },
]

/** Every selectable column for this course, in document order. */
export function availableExportFields(settings: CaSettings): ExportField[] {
  const tests: ExportField[] =
    settings.groups.length === 0
      ? settings.testPoints > 0
        ? [{ id: 'tests', kind: 'tests', points: settings.testPoints }]
        : []
      : settings.groups
          .filter((g) => g.id !== null && g.points > 0)
          .map((g) => ({ id: `tests:${g.id}`, kind: 'tests', name: g.name, points: g.points }))

  const components: ExportField[] = [
    { id: 'attendance', kind: 'attendance' as const, points: settings.attendancePoints },
    { id: 'assignments', kind: 'assignments' as const, points: settings.assignmentPoints },
    { id: 'participation', kind: 'participation' as const, points: settings.participationPoints },
    ...tests,
  ].filter((f) => (f.points ?? 0) > 0)

  return [...FIXED_FIELDS, ...components, ...resultFields(settings.total)]
}

/** The current one-click columns: identity, each CA part, the final mark and its note. */
export function defaultExportFields(settings: CaSettings): string[] {
  return availableExportFields(settings)
    .filter((f) => !['rank', 'soFar', 'missing', 'slipping'].includes(f.kind))
    .map((f) => f.id)
}

export function defaultExportOptions(settings: CaSettings): ExportOptions {
  return {
    format: 'xlsx',
    fields: defaultExportFields(settings),
    header: { title: '', subtitle: '', includeCourse: false, includeDate: false },
  }
}

function cleanText(value: string | null, limit: number): string {
  if (!value) return ''
  const oneLine = value.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim()
  return Array.from(oneLine).slice(0, limit).join('')
}

function isTrue(value: string | null): boolean {
  return value === '1' || value === 'true' || value === 'on'
}

/**
 * Only known fields survive (a stale page or a hand-edited URL can't add columns), duplicates are
 * removed and the document order comes from the settings, not from the query string. An empty or
 * invalid selection falls back to today's default export.
 */
export function parseExportOptions(params: URLSearchParams, settings: CaSettings): ExportOptions {
  const available = new Map(availableExportFields(settings).map((f) => [f.id, f]))
  const raw = [...params.getAll('fields'), ...(params.get('fields')?.split(',') ?? [])]
  const fields = [...new Set(raw)].filter((id) => available.has(id))
  return {
    format: params.get('format') === 'pdf' ? 'pdf' : 'xlsx',
    fields: fields.length > 0 ? availableExportFields(settings).filter((f) => fields.includes(f.id)).map((f) => f.id) : defaultExportFields(settings),
    header: {
      title: cleanText(params.get('title'), EXPORT_TEXT_LIMITS.title),
      subtitle: cleanText(params.get('subtitle'), EXPORT_TEXT_LIMITS.subtitle),
      includeCourse: isTrue(params.get('course')),
      includeDate: isTrue(params.get('date')),
    },
  }
}

/** The link the customization dialog downloads from. */
export function exportSearchParams(options: ExportOptions): URLSearchParams {
  const params = new URLSearchParams()
  params.set('format', options.format)
  params.set('fields', options.fields.join(','))
  if (options.header.title.trim()) params.set('title', options.header.title)
  if (options.header.subtitle.trim()) params.set('subtitle', options.header.subtitle)
  if (options.header.includeCourse) params.set('course', '1')
  if (options.header.includeDate) params.set('date', '1')
  return params
}

/** Message key and values for a column's heading, shared by the dialog and both documents. */
export function exportFieldMessage(field: ExportField): { key: string; values: Record<string, string> } {
  if (field.name !== undefined && field.kind === 'tests') {
    return { key: 'group', values: { name: field.name, points: String(field.points ?? 0) } }
  }
  return { key: field.kind, values: field.points === undefined ? {} : { points: String(field.points) } }
}
