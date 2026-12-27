import { describe, expect, it } from 'vitest'
import type { WeekRow } from '@/server/schedule/views'
import { upcomingRows } from './coming-up'

function row(key: string, startsAt: string, endsAt: string): WeekRow {
  const start = new Date(startsAt)
  return {
    occurrence: {
      key,
      courseId: 'c1',
      date: startsAt.slice(0, 10),
      startsAt: start,
      endsAt: new Date(endsAt),
      room: null,
      requireOnCampus: false,
      online: false,
      autoMeet: false,
      status: null,
      source: { kind: 'slot', slotId: 's1' },
    },
    courseTitle: 'Algorithms',
    className: 'CS L3',
    schoolName: 'UB',
    sittingKey: null,
    badge: null,
    replacesDate: null,
    canOpenCheckIn: false,
    joinWindow: null,
  }
}

const week = [
  row('mon', '2026-12-21T09:00:00Z', '2026-12-21T11:00:00Z'),
  row('thu', '2026-12-24T09:00:00Z', '2026-12-24T11:00:00Z'),
  row('fri-now', '2026-12-25T09:00:00Z', '2026-12-25T11:00:00Z'),
  row('fri-later', '2026-12-25T14:00:00Z', '2026-12-25T16:00:00Z'),
  row('sun', '2026-12-27T09:00:00Z', '2026-12-27T11:00:00Z'),
]

describe('upcomingRows', () => {
  it('keeps only classes that have not ended by now', () => {
    // Friday 10:00: Monday and Thursday are over, the in-progress and later classes stay.
    expect(upcomingRows(week, new Date('2026-12-25T10:00:00Z')).map((r) => r.occurrence.key)).toEqual([
      'fri-now',
      'fri-later',
      'sun',
    ])
  })

  it('is empty on Sunday when every class in the week is over', () => {
    expect(upcomingRows(week, new Date('2026-12-27T18:00:00Z'))).toEqual([])
  })

  it('keeps the whole week before Monday starts', () => {
    expect(upcomingRows(week, new Date('2026-12-21T08:00:00Z')).map((r) => r.occurrence.key)).toEqual(
      week.map((r) => r.occurrence.key),
    )
  })
})
