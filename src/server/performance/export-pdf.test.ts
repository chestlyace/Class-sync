import { describe, expect, it } from 'vitest'
import { type CaInput, computeCa } from './compute'
import { buildCaPdf, PDF_MIME } from './export-pdf'
import { availableExportFields, parseExportOptions } from './export-options'
import { type CaSettings, DEFAULT_SETTINGS, GROUP_NAME_MAX, MAX_GROUPS } from './rules'
import type { StudentCa } from './service'

const ALL_STARTED: CaInput['classStarted'] = { attendance: true, assignments: true, participation: true, tests: true }

function ada(): StudentCa {
  const result = computeCa(DEFAULT_SETTINGS, {
    attendance: { present: 3, partial: 0, absent: 2 },
    assignments: [{ weight: 1, mark: 10, maxMark: 20 }],
    participationNet: 5,
    tests: [],
    classStarted: ALL_STARTED,
  })
  return {
    studentId: 'UB1',
    name: 'Ada',
    matricule: 'UB1',
    result,
    attendanceRatio: 0.6,
    countedSessions: 5,
    missingWork: 2,
    slipping: true,
    rank: 1,
  }
}

/** Every piece of text drawn, in order. */
async function textsOf(input: { settings: CaSettings; rows: StudentCa[]; fields?: string[] }): Promise<string[]> {
  const buffer = await buildCaPdf({
    settings: input.settings,
    rows: input.rows,
    locale: 'en',
    courseLabel: 'Algo',
    options: input.fields && {
      format: 'pdf',
      fields: input.fields,
      header: { title: '', subtitle: '', includeCourse: true, includeDate: false },
    },
  })
  return [...buffer.toString('latin1').matchAll(/\((.*)\) Tj/g)].map((match) => match[1].replace(/\\([\\()])/g, '$1'))
}

function withGroups(names: string[]): { settings: CaSettings; row: StudentCa } {
  const groups = names.map((name, i) => ({ id: `g${i}`, name, points: 30, bestOf: null }))
  const row = ada()
  const scores = groups.map((g) => ({
    key: 'tests' as const,
    id: `tests:${g.id}`,
    name: g.name,
    points: g.points,
    ratio: 27.25 / 30,
    score: 27.25,
    status: 'scored' as const,
  }))
  row.result = { ...row.result, components: [...row.result.components, ...scores] }
  return { settings: { ...DEFAULT_SETTINGS, groups }, row }
}

describe('buildCaPdf', () => {
  it('wraps a long name and the default headings instead of cutting them', async () => {
    const name = 'Marie-Antoinette Ngo Bayiha Epse Tchoupo Nkemdirim'
    const texts = await textsOf({ settings: DEFAULT_SETTINGS, rows: [{ ...ada(), name }] })
    const all = texts.join(' ')
    expect(all).toContain(name)
    expect(all).toContain('Assignments (/20)')
    expect(all).not.toContain('...')
  })

  it('keeps two similar CA names apart', async () => {
    const { settings, row } = withGroups(['Continuous assessment number one', 'Continuous assessment number two'])
    const all = (await textsOf({ settings, rows: [row] })).join(' ')
    expect(all).toContain('Continuous assessment number one (/30)')
    expect(all).toContain('Continuous assessment number two (/30)')
  })

  it('prints every matricule and mark whole with all columns and the most CAs', async () => {
    const names = Array.from({ length: MAX_GROUPS }, (_, i) => `${i}`.padEnd(GROUP_NAME_MAX, 'W'))
    const { settings, row } = withGroups(names)
    const matricule = 'W'.repeat(30)
    const texts = await textsOf({
      settings,
      rows: [{ ...row, matricule }],
      fields: availableExportFields(settings).map((f) => f.id),
    })
    expect(texts.filter((text) => text === '27.25')).toHaveLength(MAX_GROUPS)
    // Again on each extra sheet, so its rows can be told apart.
    expect(texts.filter((text) => text === matricule).length).toBeGreaterThan(1)
    for (const name of names) expect(texts.join('')).toContain(name)
  })

  it('prints œ and Œ', async () => {
    const texts = await textsOf({ settings: DEFAULT_SETTINGS, rows: [{ ...ada(), name: 'Cœur Œuvre' }] })
    expect(texts).toContain('C\x9cur \x8cuvre')
  })

  it('makes the title bold, not the details under it', async () => {
    const buffer = await buildCaPdf({
      settings: DEFAULT_SETTINGS,
      rows: [ada()],
      locale: 'en',
      courseLabel: 'Algo',
      options: {
        format: 'pdf',
        fields: ['name'],
        header: { title: 'Term one', subtitle: '', includeCourse: true, includeDate: false },
      },
    })
    const pdf = buffer.toString('latin1')
    expect(pdf).toMatch(/\/F2 .*\(Term one\) Tj/)
    expect(pdf).toMatch(/\/F1 .*\(Course: Algo\) Tj/)
  })

  it('builds a real PDF with the chosen columns and header block', async () => {
    const options = parseExportOptions(
      new URLSearchParams('format=pdf&fields=name,rank,total,missing,slipping&title=Term%20one&course=1'),
      DEFAULT_SETTINGS,
    )
    const buffer = await buildCaPdf({
      settings: DEFAULT_SETTINGS,
      rows: [ada()],
      locale: 'en',
      courseLabel: 'Algo',
      options,
      at: new Date('2026-11-08T23:30:00Z'),
      timeZone: 'UTC',
    })
    expect(PDF_MIME).toBe('application/pdf')
    expect([...buffer.subarray(0, 5)]).toEqual([...Buffer.from('%PDF-')])
    const text = buffer.toString('latin1').replace(/\\\(/g, '(').replace(/\\\)/g, ')')
    expect(text).toContain('Term one')
    expect(text).toContain('Course: Algo')
    expect(text).toContain('Missing work')
    expect(text).toContain('Slipping')
    expect(text).not.toContain('Attendance (/5)')
  })

  it('falls back to the default columns when a stale link has no valid fields', async () => {
    const buffer = await buildCaPdf({
      settings: DEFAULT_SETTINGS,
      rows: [ada()],
      locale: 'fr',
      courseLabel: 'Algo',
      options: { format: 'pdf', fields: [], header: { title: '', subtitle: '', includeCourse: false, includeDate: false } },
    })
    expect([...buffer.subarray(0, 5)]).toEqual([...Buffer.from('%PDF-')])
  })
})
