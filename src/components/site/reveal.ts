/**
 * Reveal on scroll (reveal-on-scroll.tsx): an element marked with REVEAL is shown as rendered;
 * the client component sets `data-reveal="pending"` only on marked elements still below the fold
 * when it mounts, with motion allowed, and `"in"` once they scroll into view. Without JavaScript or
 * with reduced motion nothing changes, so the content is always there.
 * Kept out of the client module so Server Components can import the values.
 */
export const REVEAL = { 'data-reveal': '' } as const

/** Rise into place: 26px below and transparent while pending (the prototype's .rv-up). */
export const REVEAL_RISE =
  'transition-[transform,opacity] duration-300 ease-site motion-reduce:transition-none data-[reveal=pending]:translate-y-[26px] data-[reveal=pending]:opacity-0'
