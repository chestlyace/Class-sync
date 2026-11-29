/**
 * The public site's pill buttons (the prototype's .btn, lines 56-59 and 478): 52px tall, 46px
 * under 900px. Links styled as buttons; an arrow icon inside slides 4px on hover. The press
 * (Tailwind's scale, plus transform) eases over 160ms, the colours over 200ms. Pair the base with
 * one of the colours.
 */
export const siteButton =
  'inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-full border border-transparent px-[26px] text-base font-semibold [transition:transform_160ms_cubic-bezier(0.23,1,0.32,1),scale_160ms_cubic-bezier(0.23,1,0.32,1),background-color_200ms_ease,border-color_200ms_ease] active:scale-[0.97] motion-reduce:active:scale-100 [&_svg]:transition-transform [&_svg]:duration-[260ms] [&_svg]:ease-site hover:[&_svg]:translate-x-1 motion-reduce:[&_svg]:transition-none max-[899.98px]:min-h-[46px] max-[899.98px]:gap-2 max-[899.98px]:px-3.5 max-[899.98px]:text-sm max-[899.98px]:whitespace-nowrap'

/** Filled blue. */
export const siteButtonPrimary = 'bg-site-accent text-site-on-accent'

/** Outlined, on the page background. */
export const siteButtonGhost = 'border-border text-foreground hover:border-foreground'
