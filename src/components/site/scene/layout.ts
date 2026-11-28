/**
 * Where the stage's pieces stand, as pure arithmetic of the viewport (the prototype's `S` table).
 * Every x/y is an offset from the centre of the stage (the devices are centred with
 * xPercent/yPercent -50 at left/top 50%), in pixels. The engine keeps one `Layout` object and
 * refreshes it in place before each rebuild, so tweens must read it through function-based values.
 */

import { LAPTOP_PHOTO_HEIGHT, LAPTOP_PHOTO_WIDTH, LAPTOP_SCREEN, LAPTOP_SCREEN_WIDTH } from './stage/laptop-geometry'

/** The drawn phone's size before scaling (`.phone` in phone.css), and its bezel (padding). */
export const PHONE_WIDTH = 270
export const PHONE_HEIGHT = 556
export const PHONE_PADDING = 9

/** The cards that travel over the stage (the answer card, later the CA card, notes and chat). */
export const CARD_WIDTH = 440

export type Viewport = { width: number; height: number }

export type Point = { x: number; y: number }

/** A device pose: offset from the stage centre, scale, and rotations in degrees. */
export type Pose = Point & { s: number; rx: number; ry: number; rz: number }

export type Layout = {
  wide: boolean
  /** The viewport this layout was computed for (stage pixels: the stage fills it). */
  viewport: Viewport
  /** The wide layout's phone scale, so the phone fits short screens. */
  phoneScale: number
  /** Projector: facing the hero (p0), in front for check-in (p1), stepped back over the room (p4). */
  p0: Pose
  p1: Pose
  p4: Pose
  /** Phone: tilted beside the hero (f0), in front (f1), stepped back (f4). */
  f0: Pose
  f1: Pose
  f4: Pose
  /** Laptop (later chapters): off stage (l0), beside the phone (l1), close up (l2). */
  l0: Point
  l1: Point
  l2: Pose
  /** Later chapters: phone pushed off stage, laptop pushed back, phone in the middle (x only). */
  fOutX: number
  lBackX: number
  fMidX: number
}

const pose = (x: number, y: number, s: number, r: { rx?: number; ry?: number; rz?: number } = {}): Pose => ({
  x,
  y,
  s,
  rx: r.rx ?? 0,
  ry: r.ry ?? 0,
  rz: r.rz ?? 0,
})

/** `ps()` in the prototype: 1 on tall screens, smaller when the screen is short. */
export function phoneScale(height: number): number {
  return Math.min(1, (height - 190) / PHONE_HEIGHT)
}

/**
 * `wide` comes from the engine's media query (its matchMedia conditions), the same one the CSS
 * uses, never from the width: at a zoomed, fractional width (899.6 px) `innerWidth` rounds to 900.
 */
export function computeLayout({ width: W, height: H }: Viewport, wide: boolean): Layout {
  const ps = phoneScale(H)
  if (wide) {
    return {
      wide: true,
      viewport: { width: W, height: H },
      phoneScale: ps,
      p0: pose(W * 0.26, H * -0.07, 1, { ry: -16, rx: 3 }),
      f0: pose(W * 0.085, H * 0.15, 0.8 * ps, { ry: 20, rx: 6, rz: -5 }),
      p1: pose(W * -0.17, H * -0.04, 1.1),
      f1: pose(W * 0.25, H * -0.01, ps),
      p4: pose(W * -0.14, H * -0.17, 0.72),
      f4: pose(W * 0.2, H * -0.15, 0.56 * ps),
      l0: { x: W * -1.0, y: H * -0.03 },
      l1: { x: W * -0.17, y: H * -0.075 },
      l2: pose(W * 0.04, H * -0.07, 1.06),
      fOutX: W * 0.78,
      lBackX: W * -0.27,
      fMidX: W * 0.2,
    }
  }
  return {
    wide: false,
    viewport: { width: W, height: H },
    phoneScale: ps,
    p0: pose(0, H * 0.17, 1, { ry: -10, rx: 2 }),
    f0: pose(W * 0.22, H * 0.29, 0.44, { ry: 16, rx: 5, rz: -5 }),
    p1: pose(0, H * -0.25, 1),
    f1: pose(0, H * 0.11, Math.min(0.8, (H * 0.46) / PHONE_HEIGHT)),
    p4: pose(0, H * -0.28, 0.7),
    f4: pose(0, H * -0.08, Math.min(0.42, (H * 0.27) / PHONE_HEIGHT)),
    l0: { x: W * -1.7, y: H * -0.18 },
    l1: { x: W * -0.052, y: H * -0.2 },
    l2: pose(W * -0.06, H * 0.02, 1.14),
    fOutX: W * 1.3,
    lBackX: W * -0.5,
    fMidX: 0,
  }
}

/** The phone's unrotated box on screen for a pose, in viewport pixels. */
export function phoneBox(viewport: Viewport, p: Pose): { left: number; top: number; right: number; bottom: number } {
  const cx = viewport.width / 2 + p.x
  const cy = viewport.height / 2 + p.y
  const hw = (PHONE_WIDTH * p.s) / 2
  const hh = (PHONE_HEIGHT * p.s) / 2
  return { left: cx - hw, top: cy - hh, right: cx + hw, bottom: cy + hh }
}

/**
 * Where a point of the phone's screen lands on the stage (pixels from the stage's top-left), for the
 * phone at `at` with scale `s`, unrotated. `gx`, `gy` are offsets inside the glass (the screen).
 */
export function onPhone(viewport: Viewport, at: Point, s: number, gx: number, gy: number): Point {
  return {
    x: viewport.width / 2 + at.x + (PHONE_PADDING + gx - PHONE_WIDTH / 2) * s,
    y: viewport.height / 2 + at.y + (PHONE_PADDING + gy - PHONE_HEIGHT / 2) * s,
  }
}

/**
 * Where a point of the laptop photo (photo pixels, e.g. from LAPTOP_SCREEN.project) lands on the
 * stage, for the laptop at `at`, drawn `laptopWidth` pixels wide, unscaled.
 */
export function onLaptop(viewport: Viewport, at: Point, laptopWidth: number, photo: readonly [number, number]): Point {
  const k = laptopWidth / LAPTOP_PHOTO_WIDTH
  const laptopHeight = (laptopWidth * LAPTOP_PHOTO_HEIGHT) / LAPTOP_PHOTO_WIDTH
  return {
    x: viewport.width / 2 + at.x - laptopWidth / 2 + photo[0] * k,
    y: viewport.height / 2 + at.y - laptopHeight / 2 + photo[1] * k,
  }
}

/** A travelling card's scale: reading size, but never wider than the screen or taller than it allows. */
export function cardScale(viewport: Viewport, cardHeight: number): number {
  return Math.min(1, (viewport.width - 32) / CARD_WIDTH, (viewport.height - 300) / cardHeight)
}

/**
 * Where a travelling card lands in front of the laptop (prototype `atLaptop`): its top centre on
 * the top edge of the laptop's screen (4 px above, never closer than 92 px to the top of the
 * stage), at its reading scale. The cards are placed with xPercent -50 and a top origin.
 */
export function cardAtLaptop(layout: Layout, laptopWidth: number, cardHeight: number): Point & { s: number } {
  const top = onLaptop(layout.viewport, layout.l1, laptopWidth, LAPTOP_SCREEN.project(LAPTOP_SCREEN_WIDTH / 2, 0))
  return { x: top.x, y: Math.max(92, top.y - 4), s: cardScale(layout.viewport, cardHeight) }
}

/**
 * The link between the phone and the laptop (wide layout): a curve from beside the phone to
 * `laptopEnd`, and the middle of it, where the "No connection" tag sits.
 */
export function wireGeometry(layout: Layout, laptopEnd: Point): { d: string; tag: Point } {
  const { viewport, f1, phoneScale: ps } = layout
  const px = viewport.width / 2 + f1.x - (PHONE_WIDTH / 2) * ps - 12
  const py = viewport.height / 2 + f1.y + 40
  const { x: lx, y: ly } = laptopEnd
  const mx = (px + lx) / 2
  return { d: `M${px} ${py} C${mx} ${py} ${mx} ${ly} ${lx} ${ly}`, tag: { x: mx, y: (py + ly) / 2 } }
}

/**
 * A point of a travelling card on the stage, for the card placed at `at` (its top centre, scale
 * `at.s`): `ox`, `oy` are offsets inside the card's unscaled box (CARD_WIDTH wide).
 */
export function onCard(at: Point & { s: number }, ox: number, oy: number): Point {
  return { x: at.x + (ox - CARD_WIDTH / 2) * at.s, y: at.y + oy * at.s }
}

/** A card's scale that only has to fit the screen's width (the slipping student's card). */
export function widthScale(viewport: Viewport): number {
  return Math.min(1, (viewport.width - 32) / CARD_WIDTH)
}

/** Where the Excel file lands (its centre): in the middle of the stage, a little right and low when wide. */
export function excelAt({ viewport: { width: W, height: H }, wide }: Layout): Point {
  return { x: W / 2 + (wide ? W * 0.045 : 0), y: H / 2 + H * (wide ? 0.13 : 0) }
}

/** The notes card's largest scale on a narrow stage (a tablet in portrait). */
export const NOTES_MAX_SCALE = 1.15

/**
 * Where her notes card stands (its top centre) and its scale (prototype `nAt`): beside the phone
 * in the middle of the stage when wide, centred across the top of the screen on a narrow stage.
 * Narrow, the prototype filled the width with no cap (1.67x on a 768 px tablet); here it stops at
 * NOTES_MAX_SCALE, and like `cardScale` it never runs lower than 300 px above the stage's bottom
 * (the captions).
 */
export function notesAt({ viewport: { width: W, height: H }, wide }: Layout, cardHeight: number): Point & { s: number } {
  return wide
    ? { x: W / 2 - W * 0.11, y: 112, s: Math.min(1, (H - 290) / cardHeight) }
    : { x: W / 2, y: 92, s: Math.min(NOTES_MAX_SCALE, (W - 32) / CARD_WIDTH, (H - 300) / cardHeight) }
}

/** Where the test's questions leave the laptop (prototype `qStart`): 150 px below a card's top there. */
export function questionsFrom(layout: Layout, laptopWidth: number): Point {
  const at = cardAtLaptop(layout, laptopWidth, 1)
  return { x: at.x, y: at.y + 150 }
}

/** Where they land on her phone (prototype `qEnd`): 30 px above the middle of the phone at f1. */
export function questionsTo({ viewport, f1 }: Layout): Point {
  return { x: viewport.width / 2 + f1.x, y: viewport.height / 2 + f1.y - 30 }
}
