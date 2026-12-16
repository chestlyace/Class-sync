import { describe, expect, it } from 'vitest'
import { type CaInput, computeCa } from './compute'
import { buildCaPdf, PDF_MIME } from './export-pdf'
import { parseExportOptions } from './export-options'
import { DEFAULT_SETTINGS } from './rules'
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

describe('buildCaPdf', () => {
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
