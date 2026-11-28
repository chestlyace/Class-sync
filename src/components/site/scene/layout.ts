/**
 * Where the stage's pieces stand, as pure arithmetic of the viewport (the prototype's `S` table).
 * Every x/y is an offset from the centre of the stage (the devices are centred with
 * xPercent/yPercent -50 at left/top 50%), in pixels. The engine keeps one `Layout` object and
 * refreshes it in place before each rebuild, so tweens must read it through function-based values.
 */

/** The drawn phone's size before scaling (`.phone` in scene.css). */
export const PHONE_WIDTH = 270
export const PHONE_HEIGHT = 556

export type Viewport = { width: number; height: number }

export type Point = { x: number; y: number }

/** A device pose: offset from the stage centre, scale, and rotations in degrees. */
export type Pose = Point & { s: number; rx: number; ry: number; rz: number }

export type Layout = {
  wide: boolean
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
