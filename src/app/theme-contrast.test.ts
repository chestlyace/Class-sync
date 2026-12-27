import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync(new URL('./globals.css', import.meta.url), 'utf8')

/** Tokens of one selector block in globals.css. */
function tokens(block: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [, name, value] of block.matchAll(/(--[\w-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)) out[name] = value
  return out
}

function block(selector: string): Record<string, string> {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = css.match(new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`))
  expect(match, `block ${selector}`).not.toBeNull()
  return tokens(match![1])
}

/** WCAG 2.1 relative luminance and contrast ratio for two opaque hex colours. */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    const [r, g, bl] = channels.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

const AA = 4.5

describe('theme contrast', () => {
  // Public pages override the app's tokens on top of :root (and add --site-* ones).
  const root = block(':root')
  const siteLight = { ...root, ...block(':is([data-site], :root:has([data-site]))') }
  const themes: Record<string, Record<string, string>> = {
    'app light': root,
    'app dark': { ...root, ...block('.dark:not(:has([data-site]))') },
    'site light': siteLight,
    'site dark': {
      ...siteLight,
      ...block(":is([data-site][data-site-theme='dark'], :root:has([data-site][data-site-theme='dark']))"),
    },
  }

  for (const [name, t] of Object.entries(themes)) {
    it(`${name}: filled buttons, badges and counts reach WCAG AA`, () => {
      // Filled controls use --primary / --primary-foreground (or the site's --site-accent pair);
      // --primary itself is also link text on the dark surfaces.
      const pairs: [string, string][] = [
        ['--primary', '--primary-foreground'],
        ['--sidebar-primary', '--sidebar-primary-foreground'],
      ]
      if (t['--site-accent']) pairs.push(['--site-accent', '--site-on-accent'])
      for (const [bg, fg] of pairs) {
        expect(contrast(t[bg], t[fg]), `${name} ${fg} on ${bg}`).toBeGreaterThanOrEqual(AA)
      }
      if (name.startsWith('app dark')) {
        // Links on the dark app background and on cards.
        expect(contrast('#0e0e10', t['--primary'])).toBeGreaterThanOrEqual(AA)
        expect(contrast('#18181b', t['--primary'])).toBeGreaterThanOrEqual(AA)
      }
    })
  }
})
