/** The feature pages of the public site, in the order the class day plays them. */
export const FEATURE_SLUGS = ['attendance', 'tests', 'marking', 'ca', 'revision', 'assistant'] as const

export type FeatureSlug = (typeof FEATURE_SLUGS)[number]

/** True for one of the six feature slugs (a URL segment is any string). */
export function isFeatureSlug(value: string): value is FeatureSlug {
  return (FEATURE_SLUGS as readonly string[]).includes(value)
}

/** The chapters of the class scene, in class order (their strings are under `site.scene.<chapter>`). */
export const SCENE_CHAPTERS = ['checkIn', 'test', 'marking', 'ca', 'revision', 'assistant'] as const

export type SceneChapter = (typeof SCENE_CHAPTERS)[number]

/**
 * The chapter each feature page plays: its stage label and its captions (class-scene.tsx). The
 * home page plays the check-in.
 */
export const FEATURE_CHAPTERS: Record<FeatureSlug, SceneChapter> = {
  attendance: 'checkIn',
  tests: 'test',
  marking: 'marking',
  ca: 'ca',
  revision: 'revision',
  assistant: 'assistant',
}

/** The feature after this one in the class day; the last wraps to the first (prototype 1272). */
export function nextFeature(slug: FeatureSlug): FeatureSlug {
  return FEATURE_SLUGS[(FEATURE_SLUGS.indexOf(slug) + 1) % FEATURE_SLUGS.length]
}

/**
 * The stretch of the home page's class-day timeline each feature plays, in timeline units, and its
 * poster: the moment a frozen frame shows with reduced motion (class-scene.tsx `frozenAt`). A poster
 * is a resting frame, strictly inside the window: no tween on the stage is mid-way then (only the
 * time rail's steady fill), and the feature's main point is on screen. The times are the
 * prototype's (clasync-hero.html); a chapter author who moves a tween must keep the poster at rest.
 * Titles and copy live in the message files.
 */
export const FEATURES: Record<FeatureSlug, { window: readonly [number, number]; poster: number }> = {
  // Checked in: the form gone, "Checked in" up, the count settled at 38, the caption "Present. Ten
  // seconds." in; all of it done by 6.2, and the step back starts at 7 (timeline/check-in.ts).
  attendance: { window: [1.9, 10], poster: 6.6 },
  // Question 4 answered and "Saved" on her phone, the live view on the laptop, the caption "Every
  // answer is saved." in (13.45 to 13.7); the tap ended at 13.44, the pulse at 13.45 (prototype 1665-1666, 1856).
  tests: { window: [11.3, 19.6], poster: 13.55 },
  // The answer card in front of the laptop: suggested 2 / 3, the guide ticked, your comment fully
  // typed (24.9), the cursor still in the comment box until it moves at 24.95; caption "You
  // decide. Always." in (prototype 1714-1718, 1736, state: acType 24.0 to 24.9).
  marking: { window: [20.4, 29.2], poster: 24.92 },
  // Her CA card at rest: 23.5 / 30, "CA 1: 16 / 20, counted as 8 of 10", the Tests row lit
  // (32.54 to 32.89), caption "It adds itself up." in (32.5 to 33.7); the +1 cursor comes at
  // 32.9 (prototype 1378-1390, 1763, 1785).
  ca: { window: [29.6, 37.3], poster: 32.7 },
  // Her notes open beside the phone, the search hit marked (43.85), caption "Notes and files, by
  // topic." in (42.7 to 44.6); the card leaves at 44.6 (prototype 1807-1809, 1830, state: nType, nHit).
  revision: { window: [37.6, 46.4], poster: 44.2 },
  // The assistant's chat: the prompt, the three tools, the reply and the Draft (51.5); caption "It
  // drafts. You decide." in (52.1 to 54.2); the chat leaves at 52.4 (prototype 1839-1842, 1853).
  assistant: { window: [46.7, 55.4], poster: 52.25 },
}

/** The home page plays the first stretch of the timeline. */
export const HOME_WINDOW: readonly [number, number] = [0, 10]
