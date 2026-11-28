/**
 * Reveal on scroll (reveal-on-scroll.tsx): an element marked with REVEAL is shown as rendered;
 * the client component sets `data-reveal="pending"` only on marked elements still below the fold
 * when it mounts, with motion allowed, and `"in"` once their top passes the start line
 * (`data-reveal-start`, a percentage of the screen height from the top; 90 by default, the
 * prototype's `start: 'top 90%'`). Without JavaScript or with reduced motion nothing changes, so
 * the content is always there.
 * Kept out of the client module so Server Components can import the values.
 */
export const REVEAL = { 'data-reveal': '' } as const

/** The closing call to action starts when the band's top reaches 72% of the screen (prototype 1918). */
export const REVEAL_AT_72 = { 'data-reveal': '', 'data-reveal-start': '72' } as const

/*
 * The prototype's rise (1913): from y 26 and autoAlpha 0, 0.7s power3.out (= cubic-bezier(0.215,
 * 0.61, 0.355, 1)). Tailwind's translate-y sets the `translate` property, so that is what the
 * transition lists.
 */
const PENDING = 'data-[reveal=pending]:translate-y-[26px] data-[reveal=pending]:opacity-0 motion-reduce:transition-none'

/** Rise into place (the prototype's .rv-up, .h-xl and .schools h2). */
export const REVEAL_RISE = `[transition:translate_700ms_cubic-bezier(0.215,0.61,0.355,1),opacity_700ms_cubic-bezier(0.215,0.61,0.355,1)] ${PENDING}`

/**
 * The same rise for the feature tiles, which also lift 5px on hover (prototype 580-581: transform
 * 320ms, cubic-bezier(.23,1,.32,1)). The hover uses `transform`, the rise `translate`, so each
 * keeps its own timing.
 */
export const REVEAL_RISE_TILE = `[transition:translate_700ms_cubic-bezier(0.215,0.61,0.355,1),opacity_700ms_cubic-bezier(0.215,0.61,0.355,1),transform_320ms_cubic-bezier(0.23,1,0.32,1)] hover:[transform:translateY(-5px)] ${PENDING}`
