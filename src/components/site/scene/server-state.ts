import { gsap } from 'gsap'
import type { StageEls } from './timeline/types'

/**
 * The inline style properties the scene writes while it plays: through GSAP (transforms and the
 * individual translate/rotate/scale it neutralises, opacity and visibility from autoAlpha, clip
 * paths, the code glyphs' colour, dash offsets, radii, the seats' --on) and through the chapters'
 * placers (the wire tag's left/top). React's own inline styles (the laptop screen's matrix3d, bar
 * widths, --units, --k) are either not listed or put back as the server rendered them.
 */
const PLAYED_PROPS = [
  'transform',
  'translate',
  'rotate',
  'scale',
  'transform-origin',
  'opacity',
  'visibility',
  'clip-path',
  'color',
  'stroke-dashoffset',
  'border-radius',
  'left',
  'top',
  '--on',
] as const
/** Attributes the placers write (the wire's curve). */
const PLAYED_ATTRS = ['d'] as const

type Saved = { style: ReadonlyMap<string, string>; attrs: ReadonlyMap<string, string | null> }

/**
 * Each element's server state, recorded the first time a scene runs on it. Kept per element for
 * the life of the element, so a second run (React Strict Mode's double effect, a change of layout
 * or motion setting, a new locale) can never record what an earlier run left behind.
 */
const serverState = new WeakMap<Element, Saved>()

type Styled = Element & ElementCSSInlineStyle

/** The stage's elements the scene may write to: everything in it but the hero's own content. */
function stageElements({ root, copy }: StageEls): Styled[] {
  const all = [root, ...Array.from(root.querySelectorAll('*'))] as Styled[]
  return all.filter((el) => el.style && !(copy && el !== copy && copy.contains(el)))
}

/**
 * Records the stage's server state (once per element) and returns what puts it back: every
 * property the scene plays is set again to its server value (or removed), and GSAP's cached
 * transforms are reset, so the next run starts as a first mount would.
 *
 * Why: a run leaves inline residue that GSAP's own revert cannot undo. A re-layout does
 * `tl.pause(0).invalidate()`, which renders every from-tween's start values inline (the test
 * runner's `yPercent: 100`) and then drops the values the tweens had saved for reverting; the
 * next init saves those start values as the "original" ones, so the context's revert puts them
 * back. The next run's first `gsap.set` on the element then parses the left-over transform from
 * the computed matrix (`yPercent 100` becomes `y: 538px`), and no later `yPercent` tween undoes
 * it. Run this from a context's cleanup: GSAP calls cleanups after it has reverted the tweens.
 */
export function rememberServerState(els: StageEls): () => void {
  const elements = stageElements(els)
  for (const el of elements) {
    if (serverState.has(el)) continue
    serverState.set(el, {
      style: new Map(PLAYED_PROPS.map((p) => [p, el.style.getPropertyValue(p)])),
      attrs: new Map(PLAYED_ATTRS.map((a) => [a, el.getAttribute(a)])),
    })
  }
  return () => {
    // GSAP's transform cache (el._gsap) would otherwise keep the last run's x/y/scale: clearing
    // the transform through GSAP resets it to identity and re-reads it on the next tween.
    const touched = elements.filter((el) => '_gsap' in el)
    if (touched.length) gsap.set(touched, { clearProps: 'transform' })
    for (const el of elements) {
      const saved = serverState.get(el)
      if (!saved) continue
      for (const [prop, value] of saved.style) {
        if (value) {
          if (el.style.getPropertyValue(prop) !== value) el.style.setProperty(prop, value)
        } else if (el.style.getPropertyValue(prop)) {
          el.style.removeProperty(prop)
        }
      }
      for (const [name, value] of saved.attrs) {
        if (el.getAttribute(name) === value) continue
        if (value === null) el.removeAttribute(name)
        else el.setAttribute(name, value)
      }
    }
  }
}
