/** The feature pages of the public site, in the order the class day plays them. */
export const FEATURE_SLUGS = ['attendance', 'tests', 'marking', 'ca', 'revision', 'assistant'] as const

export type FeatureSlug = (typeof FEATURE_SLUGS)[number]

/** True for one of the six feature slugs (a URL segment is any string). */
export function isFeatureSlug(value: string): value is FeatureSlug {
  return (FEATURE_SLUGS as readonly string[]).includes(value)
}

/** The feature after this one in the class day; the last wraps to the first (prototype 1272). */
export function nextFeature(slug: FeatureSlug): FeatureSlug {
  return FEATURE_SLUGS[(FEATURE_SLUGS.indexOf(slug) + 1) % FEATURE_SLUGS.length]
}

/**
 * The stretch of the home page's class-day timeline each feature plays, in timeline units.
 * Titles and copy live in the message files.
 */
export const FEATURES: Record<FeatureSlug, { window: readonly [number, number] }> = {
  attendance: { window: [1.9, 10] },
  tests: { window: [11.3, 19.6] },
  marking: { window: [20.4, 29.2] },
  ca: { window: [29.6, 37.3] },
  revision: { window: [37.6, 46.4] },
  assistant: { window: [46.7, 55.4] },
}

/** The home page plays the first stretch of the timeline. */
export const HOME_WINDOW: readonly [number, number] = [0, 10]
