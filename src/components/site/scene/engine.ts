import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { timeAt } from '@/lib/site/window'
import { computeLayout, type Viewport } from './layout'
import { CODES } from './stage/data'
import { CHAPTERS } from './timeline/chapters'
import { setText } from './timeline/helpers'
import { clearTapTimes } from './timeline/taps'
import { applyState, STILL_TIME } from './timeline/state'
import type { SceneText, StageEls } from './timeline/types'

/** Pinned mode runs only when motion is allowed; the two layouts switch at 900 px. */
const WIDE = '(min-width: 900px) and (prefers-reduced-motion: no-preference)'
const NARROW = '(max-width: 899.98px) and (prefers-reduced-motion: no-preference)'

export type SceneOptions = {
  /** The stretch of the class timeline this page plays. */
  window: readonly [number, number]
  text: SceneText
  /** The scene is the top of the page: pinned, it slides up under the sticky nav, as in the prototype. */
  underNav: boolean
  /** A click on time-rail item i. */
  onRailSelect: (index: number) => void
}

const viewport = (): Viewport => ({ width: window.innerWidth, height: window.innerHeight })

/**
 * The public site's sticky nav: the `<header>` directly inside the `[data-site]` wrapper
 * (app/(site)/layout.tsx, components/site/marketing-nav.tsx). Its height does not depend on the
 * pull, so measuring it never feeds back. 0 when there is no such nav.
 */
function stickyNavHeight(root: HTMLElement): number {
  const nav = root.closest('[data-site]')?.querySelector<HTMLElement>(':scope > header')
  return nav ? nav.offsetHeight : 0
}

function writeCode(els: StageEls, code: string) {
  els.codeGlyphs.forEach((g, i) => setText(g, code[i]))
  els.typedKeys.forEach((k, i) => setText(k, code[i]))
}

/**
 * Runs the scroll scene on a rendered stage and returns its cleanup. Everything is created inside
 * one gsap.matchMedia, so the cleanup (and a change of layout or of the motion setting) reverts
 * every tween, ScrollTrigger and inline style it made, and the still layout comes back.
 */
export function startScene(els: StageEls, options: SceneOptions): () => void {
  gsap.registerPlugin(ScrollTrigger)
  const { root } = els
  const { text } = options
  const at = (progress: number) => timeAt(options.window, progress)
  const mm = gsap.matchMedia()

  mm.add({ wide: WIDE, narrow: NARROW }, (context, contextSafe) => {
    const wide = Boolean(context.conditions?.wide)
    // Tweens started later from event callbacks still belong to this context (reverted with it).
    const safe = <F extends (...args: never[]) => void>(fn: F): F =>
      contextSafe ? (contextSafe(fn) as unknown as F) : fn
    let live = true

    // Pinned mode on (the prototype's `.js` class), before anything is measured.
    root.setAttribute('data-pinned', '')

    // At the top of the page the track slides up by the sticky nav's height, so the stage fills
    // the viewport from the top while the nav floats over it, whatever else is on the page.
    // Re-measured before every ScrollTrigger refresh (the nav changes height at its breakpoint).
    const pullUnderNav = () => {
      if (!options.underNav) return
      root.style.setProperty('--cs-pull', `${stickyNavHeight(root)}px`)
    }
    pullUnderNav()

    // Wide or narrow comes from the media query that matched, as the CSS does.
    const layout = computeLayout(viewport(), wide)
    const tl = gsap.timeline({ defaults: { ease: 'power2.inOut' }, paused: true })
    tl.eventCallback('onUpdate', () => applyState(tl.time(), els, text))
    clearTapTimes(els.tap)
    applyState(0, els, text)
    for (const chapter of CHAPTERS) chapter(tl, els, layout)

    // The phone leans toward the pointer.
    let onMove: ((e: PointerEvent) => void) | null = null
    if (wide && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      gsap.set(els.phoneTilt, { transformPerspective: 1200 })
      const qx = gsap.quickTo(els.phoneTilt, 'rotationX', { duration: 0.7, ease: 'power3.out' })
      const qy = gsap.quickTo(els.phoneTilt, 'rotationY', { duration: 0.7, ease: 'power3.out' })
      const qs = gsap.quickTo(els.sheen, 'xPercent', { duration: 0.9, ease: 'power3.out' })
      onMove = (e) => {
        const nx = e.clientX / window.innerWidth - 0.5
        const ny = e.clientY / window.innerHeight - 0.5
        qy(nx * 12)
        qx(ny * -9)
        qs(nx * 36)
      }
      window.addEventListener('pointermove', onMove, { passive: true })
    }

    // The code really rotates (each lap of the bar) while the page is still at the top.
    let codeIndex = 0
    const showCode = safe(() => {
      writeCode(els, CODES[codeIndex])
      gsap.fromTo(
        els.codeGlyphs,
        { yPercent: 70, autoAlpha: 0 },
        { yPercent: 0, autoAlpha: 1, duration: 0.4, stagger: 0.035, ease: 'power3.out' },
      )
    })
    const onLap = safe(() => {
      if (tl.time() > 0.8) return
      codeIndex = (codeIndex + 1) % CODES.length
      gsap.to(els.codeGlyphs, {
        yPercent: -70,
        autoAlpha: 0,
        duration: 0.22,
        stagger: 0.035,
        ease: 'power2.in',
        onComplete: () => {
          if (live) showCode()
        },
      })
    })
    els.codeBar.addEventListener('animationiteration', onLap)

    // Time-rail items open their feature page.
    const onRailClick = (e: MouseEvent) => {
      const item = e.target instanceof Element ? e.target.closest('[data-cs="rail-item"]') : null
      const index = item ? els.railItems.indexOf(item as HTMLElement) : -1
      if (index >= 0) options.onRailSelect(index)
    }
    els.rail.addEventListener('click', onRailClick)

    // Scroll plays the page's window of the class. The timeline glides to where the scroll is, so
    // movement eases out instead of stepping with the wheel.
    const st = ScrollTrigger.create({
      trigger: root,
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: (self) => {
        gsap.to(tl, { time: at(self.progress), duration: 1.1, ease: 'power3.out', overwrite: true })
      },
    })
    // A refresh (resize, fonts, load) re-lays out: fresh positions, recorded values cleared, and
    // the timeline put back where the scroll is.
    const rebuild = () => {
      gsap.killTweensOf(tl)
      Object.assign(layout, computeLayout(viewport(), wide))
      tl.pause(0).invalidate()
      tl.time(at(st.progress))
      applyState(tl.time(), els, text)
    }
    ScrollTrigger.addEventListener('refreshInit', pullUnderNav)
    ScrollTrigger.addEventListener('refresh', rebuild)
    tl.time(at(st.progress))
    applyState(tl.time(), els, text)
    // Late fonts change sizes the tweens measured (tap positions, the pull under the nav).
    document.fonts?.ready.then(() => {
      if (live) ScrollTrigger.refresh()
    })

    return () => {
      live = false
      gsap.killTweensOf(tl)
      st.kill()
      ScrollTrigger.removeEventListener('refreshInit', pullUnderNav)
      ScrollTrigger.removeEventListener('refresh', rebuild)
      els.codeBar.removeEventListener('animationiteration', onLap)
      els.rail.removeEventListener('click', onRailClick)
      if (onMove) window.removeEventListener('pointermove', onMove)
      writeCode(els, CODES[0])
      applyState(STILL_TIME, els, text)
      root.removeAttribute('data-pinned')
      root.style.removeProperty('--cs-pull')
    }
  })

  return () => mm.revert()
}
