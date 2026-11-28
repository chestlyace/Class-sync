import { describe, expect, it } from 'vitest'
import {
  CARD_WIDTH,
  cardAtLaptop,
  cardScale,
  computeLayout,
  excelAt,
  notesAt,
  onCard,
  onLaptop,
  onPhone,
  phoneBox,
  phoneScale,
  questionsFrom,
  questionsTo,
  widthScale,
  wireGeometry,
  type Layout,
  type Viewport,
} from './layout'
import { LAPTOP_SCREEN } from './stage/laptop-geometry'

type Case = Viewport & { wide: boolean }

// `wide` is what the engine's media query (min-width: 900px) reports at that width.
const VIEWPORTS: Case[] = [
  { width: 1440, height: 900, wide: true },
  { width: 900, height: 700, wide: true },
  { width: 899, height: 700, wide: false },
  { width: 390, height: 844, wide: false },
]

function numbersIn(value: unknown): number[] {
  if (typeof value === 'number') return [value]
  if (value && typeof value === 'object') return Object.values(value).flatMap(numbersIn)
  return []
}

describe('computeLayout', () => {
  it('takes the layout from the media query, not from the width', () => {
    expect(computeLayout({ width: 900, height: 700 }, true).wide).toBe(true)
    expect(computeLayout({ width: 900, height: 700 }, false).wide).toBe(false)
    // A zoomed, fractional width can round innerWidth up to 900 while the query still says narrow.
    const narrow = computeLayout({ width: 900, height: 700 }, false)
    expect(narrow.p1.x).toBe(0)
    expect(narrow.f1.x).toBe(0)
  })

  it.each(VIEWPORTS)('gives finite numbers at $width x $height', (viewport) => {
    const values = numbersIn(computeLayout(viewport, viewport.wide))
    expect(values.length).toBeGreaterThan(40)
    for (const v of values) expect(Number.isFinite(v)).toBe(true)
  })

  it.each(VIEWPORTS)('keeps the phone inside the viewport at $width x $height', (viewport) => {
    const layout = computeLayout(viewport, viewport.wide)
    for (const key of ['f0', 'f1', 'f4'] as const) {
      const box = phoneBox(viewport, layout[key])
      expect(box.left, key).toBeGreaterThanOrEqual(0)
      expect(box.top, key).toBeGreaterThanOrEqual(0)
      expect(box.right, key).toBeLessThanOrEqual(viewport.width)
      expect(box.bottom, key).toBeLessThanOrEqual(viewport.height)
    }
  })

  it.each(VIEWPORTS)('steps both devices back for the room at $width x $height', (viewport) => {
    const layout = computeLayout(viewport, viewport.wide)
    expect(layout.p4.s).toBeLessThan(layout.p1.s)
    expect(layout.f4.s).toBeLessThan(layout.f1.s)
  })

  it('puts the projector left of the phone when wide, above it when narrow', () => {
    for (const viewport of VIEWPORTS) {
      const layout: Layout = computeLayout(viewport, viewport.wide)
      if (layout.wide) expect(layout.p1.x).toBeLessThan(layout.f1.x)
      else {
        expect(layout.p1.y).toBeLessThan(layout.f1.y)
        expect(layout.p1.x).toBe(0)
        expect(layout.f1.x).toBe(0)
      }
    }
  })

  it('matches the prototype at 1440 x 900', () => {
    const layout = computeLayout({ width: 1440, height: 900 }, true)
    expect(layout.phoneScale).toBe(1)
    expect(layout.p0).toEqual({ x: expect.closeTo(374.4, 6), y: expect.closeTo(-63, 6), s: 1, rx: 3, ry: -16, rz: 0 })
    expect(layout.f0.x).toBeCloseTo(122.4)
    expect(layout.f0.y).toBeCloseTo(135)
    expect(layout.f0.s).toBeCloseTo(0.8)
    expect(layout.f0.rz).toBe(-5)
    expect(layout.p1.x).toBeCloseTo(-244.8)
    expect(layout.p1.y).toBeCloseTo(-36)
    expect(layout.p1.s).toBeCloseTo(1.1)
    expect(layout.f1.x).toBeCloseTo(360)
    expect(layout.f1.y).toBeCloseTo(-9)
    expect(layout.f1.s).toBeCloseTo(1)
    expect(layout.p4.s).toBeCloseTo(0.72)
    expect(layout.f4.s).toBeCloseTo(0.56)
  })

  it('shrinks the wide phone on a short screen (900 x 700)', () => {
    const layout = computeLayout({ width: 900, height: 700 }, true)
    expect(layout.phoneScale).toBeCloseTo(510 / 556)
    expect(layout.f1.s).toBeCloseTo(510 / 556)
    expect(layout.f1.x).toBeCloseTo(225)
    expect(layout.f4.s).toBeCloseTo((0.56 * 510) / 556)
  })

  it('matches the prototype on a phone (390 x 844)', () => {
    const layout = computeLayout({ width: 390, height: 844 }, false)
    expect(layout.p0.y).toBeCloseTo(143.48)
    expect(layout.p1.y).toBeCloseTo(-211)
    expect(layout.f1.y).toBeCloseTo(92.84)
    expect(layout.f1.s).toBeCloseTo((844 * 0.46) / 556)
    expect(layout.f4.s).toBeCloseTo((844 * 0.27) / 556)
    expect(layout.f0.x).toBeCloseTo(85.8)
    expect(layout.f0.s).toBeCloseTo(0.44)
  })

  it('caps the narrow phone scales on a tall screen', () => {
    const layout = computeLayout({ width: 600, height: 1400 }, false)
    expect(layout.f1.s).toBeCloseTo(0.8)
    expect(layout.f4.s).toBeCloseTo(0.42)
  })
})

describe('phoneScale', () => {
  it('is 1 on tall screens and shrinks on short ones', () => {
    expect(phoneScale(900)).toBe(1)
    expect(phoneScale(746)).toBeCloseTo(1)
    expect(phoneScale(700)).toBeCloseTo(510 / 556)
  })
})

describe('laptop poses', () => {
  it('matches the prototype at 1440 x 900', () => {
    const layout = computeLayout({ width: 1440, height: 900 }, true)
    expect(layout.viewport).toEqual({ width: 1440, height: 900 })
    expect(layout.l0.x).toBeCloseTo(-1440)
    expect(layout.l0.y).toBeCloseTo(-27)
    expect(layout.l1.x).toBeCloseTo(-244.8)
    expect(layout.l1.y).toBeCloseTo(-67.5)
  })

  it('matches the prototype on a phone (390 x 844)', () => {
    const layout = computeLayout({ width: 390, height: 844 }, false)
    expect(layout.l0.x).toBeCloseTo(-663)
    expect(layout.l0.y).toBeCloseTo(-151.92)
    expect(layout.l1.x).toBeCloseTo(-20.28)
    expect(layout.l1.y).toBeCloseTo(-168.8)
  })

  it.each(VIEWPORTS)('keeps the laptop off stage before it comes in at $width x $height', (viewport) => {
    const layout = computeLayout(viewport, viewport.wide)
    // The laptop is at most 58vw wide (wide) or 130vw (narrow), centred on l0.x from the middle.
    const half = viewport.width * (viewport.wide ? 0.29 : 0.65)
    expect(viewport.width / 2 + layout.l0.x + half).toBeLessThan(0)
  })
})

describe('onPhone', () => {
  it('maps the glass onto the stage around the phone centre', () => {
    const viewport = { width: 1000, height: 800 }
    // The centre of the drawn phone (glass offset = centre minus the bezel) is the pose point.
    const centre = onPhone(viewport, { x: 100, y: -20 }, 0.5, 135 - 9, 278 - 9)
    expect(centre.x).toBeCloseTo(600)
    expect(centre.y).toBeCloseTo(380)
    // The glass's top-left corner, at half size.
    const corner = onPhone(viewport, { x: 100, y: -20 }, 0.5, 0, 0)
    expect(corner.x).toBeCloseTo(600 - 126 * 0.5)
    expect(corner.y).toBeCloseTo(380 - 269 * 0.5)
  })
})

describe('onLaptop', () => {
  it('maps photo pixels onto the stage at the drawn size', () => {
    const viewport = { width: 1440, height: 900 }
    const at = { x: -244.8, y: -67.5 }
    // 488 px wide is half the photo: the photo's top-left and centre.
    const tl = onLaptop(viewport, at, 488, [0, 0])
    expect(tl.x).toBeCloseTo(720 - 244.8 - 244)
    expect(tl.y).toBeCloseTo(450 - 67.5 - 151.75)
    const mid = onLaptop(viewport, at, 488, [488, 303.5])
    expect(mid.x).toBeCloseTo(720 - 244.8)
    expect(mid.y).toBeCloseTo(450 - 67.5)
  })
})

describe('cardScale', () => {
  it('is 1 on a large screen, and fits narrow or short screens', () => {
    expect(cardScale({ width: 1440, height: 900 }, 420)).toBe(1)
    expect(cardScale({ width: 390, height: 844 }, 420)).toBeCloseTo(358 / 440)
    expect(cardScale({ width: 1280, height: 640 }, 425)).toBeCloseTo(340 / 425)
  })
})

describe('wireGeometry', () => {
  it('runs from beside the phone to the laptop end, with the tag in the middle', () => {
    const layout = computeLayout({ width: 1440, height: 900 }, true)
    const end = onLaptop(layout.viewport, layout.l1, 840, LAPTOP_SCREEN.project(560, 200))
    const { d, tag } = wireGeometry(layout, end)
    // The phone end: left of the phone (half its width, 12 px more), 40 px below its centre.
    const px = 720 + 360 - 135 - 12
    const py = 450 - 9 + 40
    expect(d.startsWith(`M${px} ${py} C`)).toBe(true)
    expect(d.endsWith(`${end.x} ${end.y}`)).toBe(true)
    expect(tag.x).toBeCloseTo((px + end.x) / 2)
    expect(tag.y).toBeCloseTo((py + end.y) / 2)
  })
})

describe('cardAtLaptop', () => {
  it('puts the card on the top edge of the laptop screen, at reading size', () => {
    const layout = computeLayout({ width: 1440, height: 900 }, true)
    const top = onLaptop(layout.viewport, layout.l1, 840, LAPTOP_SCREEN.project(280, 0))
    const at = cardAtLaptop(layout, 840, 420)
    expect(at.x).toBeCloseTo(top.x)
    expect(at.y).toBeCloseTo(Math.max(92, top.y - 4))
    expect(at.s).toBe(1)
  })

  it('never goes closer than 92 px to the top of the stage', () => {
    // A short wide screen puts the laptop's screen near the top: the card stops at 92.
    const short = computeLayout({ width: 1280, height: 400 }, true)
    expect(cardAtLaptop(short, 320, 300).y).toBe(92)
    // On a phone the card fits the width.
    const layout = computeLayout({ width: 390, height: 844 }, false)
    const at = cardAtLaptop(layout, 390 * 1.3, 420)
    expect(at.y).toBeGreaterThanOrEqual(92)
    expect(at.s).toBeCloseTo(358 / 440)
  })
})

describe('onCard', () => {
  it('maps a point of the unscaled card onto the stage around its top centre', () => {
    const at = { x: 500, y: 120, s: 0.8 }
    expect(onCard(at, CARD_WIDTH / 2, 0)).toEqual({ x: 500, y: 120 })
    const p = onCard(at, 300, 200)
    expect(p.x).toBeCloseTo(500 + (300 - 220) * 0.8)
    expect(p.y).toBeCloseTo(120 + 200 * 0.8)
  })
})

describe('widthScale', () => {
  it('is 1 when the card fits, and fits the width otherwise', () => {
    expect(widthScale({ width: 1440, height: 400 })).toBe(1)
    expect(widthScale({ width: 390, height: 844 })).toBeCloseTo(358 / 440)
  })
})

describe('excelAt', () => {
  it('lands a little right of the middle and low when wide, in the middle on a phone', () => {
    const wide = excelAt(computeLayout({ width: 1440, height: 900 }, true))
    expect(wide.x).toBeCloseTo(720 + 1440 * 0.045)
    expect(wide.y).toBeCloseTo(450 + 900 * 0.13)
    expect(excelAt(computeLayout({ width: 390, height: 844 }, false))).toEqual({ x: 195, y: 422 })
  })
})

describe('notesAt', () => {
  it('stands beside the phone when wide, at most reading size for the screen height', () => {
    const at = notesAt(computeLayout({ width: 1440, height: 900 }, true), 400)
    expect(at.x).toBeCloseTo(720 - 1440 * 0.11)
    expect(at.y).toBe(112)
    expect(at.s).toBe(1)
    expect(notesAt(computeLayout({ width: 1280, height: 640 }, true), 400).s).toBeCloseTo(350 / 400)
  })

  it('runs across the top of a narrow stage, centred, as wide as the screen allows up to 1.15', () => {
    const phone = notesAt(computeLayout({ width: 390, height: 844 }, false), 400)
    expect(phone.x).toBe(195)
    expect(phone.y).toBe(92)
    expect(phone.s).toBeCloseTo(358 / 440)
    // A tablet in portrait: the width would allow 1.67, the cap holds it at 1.15.
    const tablet = notesAt(computeLayout({ width: 768, height: 1024 }, false), 400)
    expect(tablet.x).toBe(384)
    expect(tablet.s).toBeCloseTo(1.15)
    // Just under 900 px wide but short: the height decides (it stays clear of the captions).
    const short = notesAt(computeLayout({ width: 899, height: 700 }, false), 400)
    expect(short.x).toBeCloseTo(449.5)
    expect(short.s).toBeCloseTo(1)
    expect(notesAt(computeLayout({ width: 390, height: 560 }, false), 400).s).toBeCloseTo(260 / 400)
  })
})

describe('questionsFrom and questionsTo', () => {
  it('leave from 150 px below a card on the laptop and land above the middle of the phone', () => {
    const layout = computeLayout({ width: 1440, height: 900 }, true)
    const card = cardAtLaptop(layout, 840, 1)
    const from = questionsFrom(layout, 840)
    expect(from.x).toBeCloseTo(card.x)
    expect(from.y).toBeCloseTo(card.y + 150)
    const to = questionsTo(layout)
    expect(to.x).toBeCloseTo(720 + layout.f1.x)
    expect(to.y).toBeCloseTo(450 + layout.f1.y - 30)
  })
})
