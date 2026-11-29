import { describe, expect, it } from 'vitest'
import { restorePlan } from './restore-plan'

const map = (entries: Record<string, string | null>) => new Map(Object.entries(entries))

describe('restorePlan', () => {
  it('removes what the scene added and puts back what it changed', () => {
    const before = map({ width: '40%', transform: 'matrix3d(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1)' })
    const now = map({
      width: '40%',
      transform: 'translate(0px, 538px)',
      opacity: '1',
      visibility: 'inherit',
      filter: 'blur(2px)',
      '--glow': '0.4',
    })
    const plan = restorePlan(before, now)
    expect(plan.set).toEqual([['transform', 'matrix3d(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1)']])
    expect([...plan.remove].sort()).toEqual(['--glow', 'filter', 'opacity', 'visibility'])
  })

  it('writes back values the scene removed', () => {
    const plan = restorePlan(map({ width: '40%' }), map({}))
    expect(plan.set).toEqual([['width', '40%']])
    expect(plan.remove).toEqual([])
  })

  it('leaves names it is told to keep, whatever they are now', () => {
    const before = map({ '--k': '0.5', '--units': '10' })
    const now = map({ '--k': '0.86', '--units': '8.3', '--cs-pull': '74px', transform: 'scale(2)' })
    const plan = restorePlan(before, now, new Set(['--k', '--units', '--cs-pull']))
    expect(plan.set).toEqual([])
    expect(plan.remove).toEqual(['transform'])
  })

  it('treats attributes the same way: null is absent', () => {
    const before = map({ d: 'M0 0', 'data-svg-origin': null })
    const now = map({ d: 'M933 481 C1 2 3 4 5 6', 'data-svg-origin': '12 4' })
    const plan = restorePlan(before, now)
    expect(plan.set).toEqual([['d', 'M0 0']])
    expect(plan.remove).toEqual(['data-svg-origin'])
  })

  it('does nothing when nothing changed', () => {
    const same = map({ width: '40%', d: 'M0 0', gone: null })
    expect(restorePlan(same, same)).toEqual({ set: [], remove: [] })
  })
})
