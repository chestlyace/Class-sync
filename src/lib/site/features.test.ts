import { describe, expect, it } from 'vitest'
import { FEATURES, FEATURE_SLUGS, isFeatureSlug, nextFeature } from './features'

describe('isFeatureSlug', () => {
  it('accepts the six feature slugs', () => {
    for (const slug of FEATURE_SLUGS) expect(isFeatureSlug(slug)).toBe(true)
  })

  it('refuses anything else', () => {
    for (const value of ['', 'nope', 'CA', 'shared', 'attendance/', ' tests']) {
      expect(isFeatureSlug(value), value).toBe(false)
    }
  })
})

describe('nextFeature', () => {
  it('follows the class day', () => {
    expect(nextFeature('attendance')).toBe('tests')
    expect(nextFeature('tests')).toBe('marking')
    expect(nextFeature('marking')).toBe('ca')
    expect(nextFeature('ca')).toBe('revision')
    expect(nextFeature('revision')).toBe('assistant')
  })

  it('wraps from the last feature to the first', () => {
    expect(nextFeature('assistant')).toBe('attendance')
  })
})

describe('FEATURES posters', () => {
  it('lie strictly inside their window', () => {
    for (const slug of FEATURE_SLUGS) {
      const { window, poster } = FEATURES[slug]
      expect(poster, slug).toBeGreaterThan(window[0])
      expect(poster, slug).toBeLessThan(window[1])
    }
  })
})
