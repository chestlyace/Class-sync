import { describe, expect, it } from 'vitest'
import en from '../../../messages/en.json'
import fr from '../../../messages/fr.json'
import { FEATURE_SLUGS } from './features'

type Node = string | Node[] | { [key: string]: Node }

/** Every leaf of the tree as `path -> string`. Array items are addressed by their index. */
function leaves(node: unknown, prefix: string, out: Record<string, unknown> = {}): Record<string, unknown> {
  if (node !== null && typeof node === 'object') {
    for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
      leaves(value, prefix ? `${prefix}.${key}` : key, out)
    }
  } else {
    out[prefix] = node
  }
  return out
}

type FeatureBlock = {
  time: string
  name: string
  title: string
  sub: string
  meta: { title: string; description: string }
  points: Record<string, { title: string; body: string }>
}

const site = { en: en.site as unknown as Node, fr: fr.site as unknown as Node }
const flat = { en: leaves(site.en, ''), fr: leaves(site.fr, '') }
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()

describe('site messages', () => {
  it('has the same key paths in en and fr', () => {
    expect(Object.keys(flat.fr).sort()).toEqual(Object.keys(flat.en).sort())
  })

  it('has the expected top-level sections', () => {
    expect(Object.keys(en.site).sort()).toEqual(
      ['features', 'footer', 'home', 'nav', 'questions', 'scene', 'schools', 'theme'].sort(),
    )
  })

  it('has no empty strings', () => {
    for (const lang of ['en', 'fr'] as const) {
      for (const [key, value] of Object.entries(flat[lang])) {
        expect(typeof value, `${lang}:site.${key}`).toBe('string')
        expect((value as string).trim(), `${lang}:site.${key}`).not.toBe('')
      }
    }
  })

  it('has no em dash and no en dash', () => {
    for (const lang of ['en', 'fr'] as const) {
      for (const [key, value] of Object.entries(flat[lang])) {
        expect(value as string, `${lang}:site.${key}`).not.toMatch(/[–—]/)
      }
    }
  })

  it('uses the same {placeholders} in en and fr', () => {
    for (const [key, value] of Object.entries(flat.en)) {
      expect(placeholders(flat.fr[key] as string), `site.${key}`).toEqual(placeholders(value as string))
    }
  })

  it('has no text that next-intl would read as markup or a quoted placeholder', () => {
    for (const lang of ['en', 'fr'] as const) {
      for (const [key, value] of Object.entries(flat[lang])) {
        // A single quote right before { or } starts ICU quoting, and < starts a rich-text tag.
        expect(value as string, `${lang}:site.${key}`).not.toMatch(/'[{}]|</)
      }
    }
  })

  it('has one block per feature page, with the fields every page needs', () => {
    for (const lang of ['en', 'fr'] as const) {
      const features = (lang === 'en' ? en : fr).site.features as unknown as Record<string, Record<string, unknown>>
      expect(Object.keys(features).filter((k) => k !== 'shared').sort(), lang).toEqual([...FEATURE_SLUGS].sort())
      for (const slug of FEATURE_SLUGS) {
        const block = features[slug] as unknown as FeatureBlock
        for (const field of ['time', 'name', 'title', 'sub'] as const) {
          expect(typeof block[field], `${lang}:${slug}.${field}`).toBe('string')
        }
        expect(typeof block.meta.title, `${lang}:${slug}.meta.title`).toBe('string')
        expect(typeof block.meta.description, `${lang}:${slug}.meta.description`).toBe('string')
        // Points are numbered p1..pN with no gaps, and every one has a title and a body.
        const keys = Object.keys(block.points)
        expect(keys.length, `${lang}:${slug} points`).toBeGreaterThanOrEqual(4)
        keys.forEach((key, i) => {
          expect(key, `${lang}:${slug} points order`).toBe(`p${i + 1}`)
          expect(typeof block.points[key].title, `${lang}:${slug}.points.${key}.title`).toBe('string')
          expect(typeof block.points[key].body, `${lang}:${slug}.points.${key}.body`).toBe('string')
        })
      }
    }
  })

  it('has a grid block with three facts for every feature', () => {
    const grid = en.site.home.grid as unknown as Record<string, Record<string, Record<string, unknown>>>
    for (const slug of FEATURE_SLUGS) {
      expect(Object.keys(grid[slug].facts), slug).toEqual(['f1', 'f2', 'f3'])
      expect(Object.keys(grid[slug].viz).length, slug).toBeGreaterThan(0)
    }
  })

  it('has a caption chapter in the scene for every feature', () => {
    const scene = en.site.scene as unknown as Record<string, Record<string, unknown>>
    for (const chapter of ['checkIn', 'test', 'marking', 'ca', 'revision', 'assistant']) {
      expect(Object.keys(scene[chapter].captions as object).length, chapter).toBeGreaterThanOrEqual(3)
    }
  })

  it('has the five questions', () => {
    expect(Object.keys(en.site.questions.items)).toEqual(['marks', 'ai', 'cheating', 'connection', 'install'])
  })
})
