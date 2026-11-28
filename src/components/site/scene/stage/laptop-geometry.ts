import { homography } from '@/lib/site/homography'

/**
 * The laptop is a photo (public/site/laptop.webp) with a live screen laid over the photo's screen
 * in perspective. Pure numbers, shared by the laptop component (laptop.tsx), the layout maths
 * (layout.ts) and the chapters that place things on the laptop's screen.
 */

/** The photo's size in pixels: the laptop is drawn at this size, then scaled to its box. */
export const LAPTOP_PHOTO_WIDTH = 976
export const LAPTOP_PHOTO_HEIGHT = 607

/** The screen's corners in the photo (top-left, top-right, bottom-right, bottom-left), prototype `Q`. */
export const LAPTOP_SCREEN_QUAD: [[number, number], [number, number], [number, number], [number, number]] = [
  [290.7, 24.9],
  [818.5, 63.2],
  [764.9, 435.4],
  [233.9, 384.3],
]

/** The live screen's design size, before it is mapped onto the photo (prototype `SW`, `SH`). */
export const LAPTOP_SCREEN_WIDTH = 560
export const LAPTOP_SCREEN_HEIGHT = 350

/**
 * The screen's `matrix3d` (transform-origin 0 0) and `project(x, y)`: where a point of the screen
 * lands in the photo, in photo pixels.
 */
export const LAPTOP_SCREEN = homography(LAPTOP_SCREEN_QUAD, LAPTOP_SCREEN_WIDTH, LAPTOP_SCREEN_HEIGHT)
