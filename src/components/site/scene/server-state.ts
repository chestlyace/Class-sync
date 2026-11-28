import { gsap } from 'gsap'
import { restorePlan, type NameValues } from './restore-plan'
import type { StageEls } from './timeline/types'

/**
 * Inline values someone other than the timeline owns and may change after the record, so a
 * teardown leaves them as they are now:
 * - `--k`: the laptop's fit, set by its ResizeObserver (stage/laptop.tsx) whenever its box resizes;
 * - `--units`: the track length, rendered by React (class-scene.tsx) and changed with the window
 *   before the old run's cleanup;
 * - `--cs-pull`: the pull under the nav, set and removed by the engine itself.
 * Everything else on the stage (React's other inline styles included) goes back to its record.
 */
const OWNED = new Set(['--k', '--units', '--cs-pull'])
/**
 * Attributes a run may write: the wire's curve (`d`, placers) and GSAP's SVG transform bookkeeping.
 * Recorded on SVG elements only (HTML elements get their transforms inline).
 */
const SVG_ATTRS = ['d', 'transform', 'data-svg-origin'] as const

type Styled = Element & ElementCSSInlineStyle
type Saved = { style: NameValues; attrs: NameValues }

/**
 * Each element's server state, recorded the first time a scene runs on it. Kept for the life of
 * the element, so a later run (React Strict Mode's double effect, a change of layout or motion
 * setting, a new locale) can never record what an earlier run left behind.
 */
const serverState = new WeakMap<Element, Saved>()

/** The stage's elements the scene may write to: everything in it but the hero's own content. */
function stageElements({ root, copy }: StageEls): Styled[] {
  const all = [root, ...Array.from(root.querySelectorAll('*'))] as Styled[]
  return all.filter((el) => el.style && !(copy && el !== copy && copy.contains(el)))
}

/** Every inline style property on the element now (longhands and custom properties). */
function inlineStyle(el: Styled): Map<string, string> {
  const style = new Map<string, string>()
  for (let i = 0; i < el.style.length; i++) {
    const name = el.style.item(i)
    style.set(name, el.style.getPropertyValue(name))
  }
  return style
}

function svgAttrs(el: Element): Map<string, string | null> {
  return new Map(el instanceof SVGElement ? SVG_ATTRS.map((a) => [a, el.getAttribute(a)]) : [])
}

/**
 * Records the stage's server state (once per element) and returns what puts it back: after GSAP's
 * transform cache is reset, every inline style property a run added is removed and every one it
 * changed is set back (OWNED aside), and the SVG attributes are restored. No list of what chapters
 * tween: whatever they write, the record is the reference.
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
    if (!serverState.has(el)) serverState.set(el, { style: inlineStyle(el), attrs: svgAttrs(el) })
  }
  return () => {
    // GSAP's transform cache (el._gsap) would otherwise keep the last run's x/y/scale: clearing
    // the transform through GSAP resets it to identity and re-reads it on the next tween. The
    // record then puts back whatever transform the server had (the laptop screen's matrix3d).
    const touched = elements.filter((el) => '_gsap' in el)
    if (touched.length) gsap.set(touched, { clearProps: 'transform' })
    for (const el of elements) {
      const saved = serverState.get(el)
      if (!saved) continue
      const style = restorePlan(saved.style, inlineStyle(el), OWNED)
      for (const name of style.remove) el.style.removeProperty(name)
      for (const [name, value] of style.set) el.style.setProperty(name, value)
      const attrs = restorePlan(saved.attrs, svgAttrs(el))
      for (const name of attrs.remove) el.removeAttribute(name)
      for (const [name, value] of attrs.set) el.setAttribute(name, value)
    }
  }
}
