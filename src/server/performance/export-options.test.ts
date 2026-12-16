import { describe, expect, it } from 'vitest'
import {
  availableExportFields,
  defaultExportFields,
  exportSearchParams,
  parseExportOptions,
} from './export-options'
import { DEFAULT_SETTINGS, type CaSettings } from './rules'

const settings: CaSettings = {
  ...DEFAULT_SETTINGS,
  testPoints: 10,
  groups: [
    { id: 'g1', name: 'CA 1', points: 4, bestOf: null },
    { id: 'g2', name: 'CA 2', points: 6, bestOf: null },
  ],
}

describe('export options', () => {
  it('lists fixed, component and result fields in document order, including named CAs', () => {
    expect(availableExportFields(settings).map((f) => f.id)).toEqual([
      'matricule',
      'name',
      'rank',
      'attendance',
      'assignments',
      'participation',
      'tests:g1',
      'tests:g2',
      'soFar',
      'total',
      'missing',
      'slipping',
      'note',
    ])
  })

  it('keeps the current one-click columns as defaults', () => {
    expect(defaultExportFields(settings)).toEqual([
      'matricule',
      'name',
      'attendance',
      'assignments',
      'participation',
      'tests:g1',
      'tests:g2',
      'total',
      'note',
    ])
  })

  it('drops unknown and duplicate fields and restores document order', () => {
    const options = parseExportOptions(new URLSearchParams('fields=note,attendance,bogus,attendance,tests:g2'), settings)
    expect(options.fields).toEqual(['attendance', 'tests:g2', 'note'])
    expect(options.format).toBe('xlsx')
  })

  it('falls back to the default export when no valid field is selected', () => {
    for (const query of ['', 'fields=', 'fields=bogus']) {
      expect(parseExportOptions(new URLSearchParams(query), settings).fields).toEqual(defaultExportFields(settings))
    }
  })

  it('cleans the header text and only accepts true booleans', () => {
    const options = parseExportOptions(
      new URLSearchParams('format=pdf&title=%20%20First%0Aterm%20&subtitle=Note&course=true&date=1'),
      settings,
    )
    expect(options.format).toBe('pdf')
    expect(options.header).toEqual({ title: 'First term', subtitle: 'Note', includeCourse: true, includeDate: true })
  })

  it('round-trips through the download link', () => {
    const options = parseExportOptions(new URLSearchParams('fields=note,name,tests:g2&format=pdf&title=Term%20one&date=1'), settings)
    expect(parseExportOptions(exportSearchParams(options), settings)).toEqual(options)
  })
})
