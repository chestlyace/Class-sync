import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { timeAt } from '@/lib/site/window'
import { computeLayout, type Layout, type Viewport } from './layout'
import { rememberServerState } from './server-state'
import { CODES } from './stage/data'
import { CHAPTERS } from './timeline/chapters'
import { setText } from './timeline/helpers'
import { clearMarkTimes } from './timeline/taps'
import { applyState, STILL_TIME } from './timeline/state'
import type { SceneText, StageEls } from './timeline/types'

/** Pinned mode runs only when motion is allowed; the two layouts switch at 900 px. */
const WIDE = '(min-width: 900px) and (prefers-reduced-motion: no-preference)'
const NARROW = '(max-width: 899.98px) and (prefers-reduced-motion: no-preference)'
/** A frozen frame (feature pages) is for reduced motion, with the same two layouts. */
const FROZEN_WIDE = '(min-width: 900px) and (prefers-reduced-motion: reduce)'
const FROZEN_NARROW = '(max-width: 899.98px) and (prefers-reduced-motion: reduce)'
/** How long a frozen frame waits for resizing to settle before it lays itself out again. */
const FROZEN_RESIZE_DELAY = 150
/**
 * On a touch screen, a height-only change smaller than this is the address bar showing or hiding
 * while the page scrolls: the frozen frame keeps its layout (a turn or a new width re-lays out).
 */
const ADDRESS_BAR_SLACK = 160

export type SceneOptions = {
  /** The stretch of the class timeline this page plays. */
  window: readonly [number, number]
  text: SceneText
  /** The scene is the top of the page: pinned, it slides up under the sticky nav, as in the prototype. */
  underNav: boolean
  /** A click on time-rail item i. */
  onRailSelect: (index: number) => void
  /**
   * With reduced motion, show one still frame at this timeline time (a feature's poster) laid out
   * as in pinned mode, instead of the server's still layout. Feature pages only; `undefined` keeps
   * the still layout.
   */
  frozenAt: number | undefined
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

/**
 * The element a full page load's URL hash points at (`/#features`), while it still says where the
 * page should be. The browser scrolled to it in the server's short still layout, before the scene
 * pinned and the track grew above it; `keepLoadHashInView` brings it back. Read once per document,
 * at the first start (`undefined` until then); dropped as soon as the visitor scrolls, points or
 * types, so a later start (a resize across 900 px, React Strict Mode's second run) never takes the
 * page from where the visitor has taken it. Client navigations need none of this: Next scrolls to
 * a hash after the scene has pinned (class-scene.tsx).
 */
let loadHashTarget: HTMLElement | null | undefined

/** What a visitor does to move the page (or to leave it, which also ends the load's hash). */
const VISITOR_INPUT = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const

function readLoadHashTarget(): HTMLElement | null {
  // A reload or a Back/Forward load: the browser restores the visitor's own position instead.
  const entry = performance.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined
  if (entry && entry.type !== 'navigate') return null
  let id: string
  try {
    id = decodeURIComponent(location.hash.slice(1))
  } catch {
    return null
  }
  const target = id ? document.getElementById(id) : null
  if (!target) return null
  // Only if the page is still where the browser put it: the target at its scroll margin, or the
  // page scrolled as far as it goes.
  const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0
  const wanted = target.getBoundingClientRect().top + window.scrollY - margin
  const max = document.documentElement.scrollHeight - window.innerHeight
  if (Math.abs(window.scrollY - Math.max(0, Math.min(wanted, max))) > 2) return null
  const drop = () => {
    loadHashTarget = null
    for (const type of VISITOR_INPUT) window.removeEventListener(type, drop, true)
  }
  for (const type of VISITOR_INPUT) window.addEventListener(type, drop, { capture: true, passive: true })
  return target
}

/** Brings a full load's hash target back into view now that the stage is pinned (loadHashTarget). */
function keepLoadHashInView() {
  if (loadHashTarget?.isConnected) loadHashTarget.scrollIntoView({ block: 'start', behavior: 'instant' })
}

function writeCode(els: StageEls, code: string) {
  els.codeGlyphs.forEach((g, i) => setText(g, code[i]))
  els.typedKeys.forEach((k, i) => setText(k, code[i]))
}

/** The master timeline, and what places the stage's drawn pieces (the wire) for the layout. */
type Built = { tl: gsap.core.Timeline; place: () => void }

/**
 * The master timeline, paused: every chapter's tweens at their own times (CHAPTERS), with
 * `applyState` following it. Chapters read `layout` lazily, so a re-layout refreshes it in place;
 * what a chapter returns places pieces that are not tweened (run now and on every re-layout).
 */
function buildTimeline(els: StageEls, text: SceneText, layout: Layout): Built {
  const tl = gsap.timeline({ defaults: { ease: 'power2.inOut' }, paused: true })
  tl.eventCallback('onUpdate', () => applyState(tl.time(), els, text))
  clearMarkTimes(els.tap)
  clearMarkTimes(els.wirePulse)
  applyState(0, els, text)
  const placers: Array<() => void> = []
  for (const chapter of CHAPTERS) {
    const place = chapter(tl, els, layout)
    if (place) placers.push(place)
  }
  const place = () => placers.forEach((p) => p())
  place()
  return { tl, place }
}

/**
 * Lays the stage out again for the current viewport: fresh positions, recorded values cleared, and
 * the timeline put back at `time`.
 */
function relayout({ tl, place }: Built, els: StageEls, text: SceneText, layout: Layout, wide: boolean, time: number) {
  gsap.killTweensOf(tl)
  Object.assign(layout, computeLayout(viewport(), wide))
  place()
  tl.pause(0).invalidate()
  tl.time(time)
  applyState(tl.time(), els, text)
}

/** Time-rail items open their feature page. Returns the cleanup. */
function listenToRail(els: StageEls, onSelect: (index: number) => void): () => void {
  const onClick = (e: MouseEvent) => {
    const item = e.target instanceof Element ? e.target.closest('[data-cs="rail-item"]') : null
    const index = item ? els.railItems.indexOf(item as HTMLElement) : -1
    if (index >= 0) onSelect(index)
  }
  els.rail.addEventListener('click', onClick)
  return () => els.rail.removeEventListener('click', onClick)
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
  // Before anything pins: where the browser put a full load's hash target (loadHashTarget).
  if (loadHashTarget === undefined) loadHashTarget = readLoadHashTarget()
  const mm = gsap.matchMedia()

  mm.add({ wide: WIDE, narrow: NARROW }, (context, contextSafe) => {
    const wide = Boolean(context.conditions?.wide)
    // Tweens started later from event callbacks still belong to this context (reverted with it).
    const safe = <F extends (...args: never[]) => void>(fn: F): F =>
      contextSafe ? (contextSafe(fn) as unknown as F) : fn
    let live = true
    // Before anything is written: what the cleanup puts back (server-state.ts).
    const restoreServerState = rememberServerState(els)

    // Pinned mode on (the prototype's `.js` class), before anything is measured. `data-staged`
    // carries the stage layout pinned mode shares with the frozen frame.
    root.setAttribute('data-pinned', '')
    root.setAttribute('data-staged', '')

    // At the top of the page the track slides up by the sticky nav's height, so the stage fills
    // the viewport from the top while the nav floats over it, whatever else is on the page.
    // Re-measured before every ScrollTrigger refresh (the nav changes height at its breakpoint).
    const pullUnderNav = () => {
      if (!options.underNav) return
      root.style.setProperty('--cs-pull', `${stickyNavHeight(root)}px`)
    }
    pullUnderNav()
    // The track has its pinned length: a full load of /#features shows the grid again.
    keepLoadHashInView()

    // Wide or narrow comes from the media query that matched, as the CSS does.
    const layout = computeLayout(viewport(), wide)
    const built = buildTimeline(els, text, layout)
    const { tl } = built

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

    const stopRail = listenToRail(els, options.onRailSelect)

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
    const rebuild = () => relayout(built, els, text, layout, wide, at(st.progress))
    ScrollTrigger.addEventListener('refreshInit', pullUnderNav)
    ScrollTrigger.addEventListener('refresh', rebuild)
    tl.time(at(st.progress))
    applyState(tl.time(), els, text)
    // Late fonts change sizes the tweens measured (tap positions, the pull under the nav).
    document.fonts?.ready.then(() => {
      if (!live) return
      ScrollTrigger.refresh()
      keepLoadHashInView()
    })

    return () => {
      live = false
      gsap.killTweensOf(tl)
      st.kill()
      ScrollTrigger.removeEventListener('refreshInit', pullUnderNav)
      ScrollTrigger.removeEventListener('refresh', rebuild)
      els.codeBar.removeEventListener('animationiteration', onLap)
      stopRail()
      if (onMove) window.removeEventListener('pointermove', onMove)
      writeCode(els, CODES[0])
      applyState(STILL_TIME, els, text)
      root.removeAttribute('data-pinned')
      root.removeAttribute('data-staged')
      root.style.removeProperty('--cs-pull')
      context.ignore(restoreServerState)
    }
  })

  // Reduced motion on a feature page: one still frame of the page's own chapter (its poster), laid
  // out as in pinned mode (`data-staged` carries the shared stage rules in the stylesheets).
  // Nothing follows the scroll: no ScrollTrigger, no pin, no tall track, no tilt, no code
  // rotation, no glide.
  const { frozenAt } = options
  if (frozenAt !== undefined) {
    mm.add({ wide: FROZEN_WIDE, narrow: FROZEN_NARROW }, (context) => {
      const wide = Boolean(context.conditions?.wide)
      const time = frozenAt
      let live = true
      const restoreServerState = rememberServerState(els)

      root.setAttribute('data-frozen', '')
      root.setAttribute('data-staged', '')
      // The chapter's captions are listed under the frame (stage/captions.tsx, CaptionList): the
      // one on the stage is not read a second time.
      els.caps.setAttribute('aria-hidden', 'true')
      let laidOut = viewport()
      const layout = computeLayout(laidOut, wide)
      const built = buildTimeline(els, text, layout)
      const { tl } = built
      tl.time(time)
      applyState(tl.time(), els, text)
      const stopRail = listenToRail(els, options.onRailSelect)

      const layOutAgain = () => {
        laidOut = viewport()
        relayout(built, els, text, layout, wide, time)
      }
      // A resize or a turn of the phone lays the frame out again once it settles (crossing 900 px
      // is a change of media query: gsap reverts this context and runs it again). On a touch
      // screen, a small height-only change (the address bar showing or hiding while the page
      // scrolls) is left alone, so the devices don't shift; a new width or a turn always counts.
      const touch = window.matchMedia('(pointer: coarse)').matches
      let timer: ReturnType<typeof setTimeout> | undefined
      let turned = false
      const schedule = (turn: boolean) => {
        turned ||= turn
        clearTimeout(timer)
        timer = setTimeout(() => {
          const force = turned
          turned = false
          if (!live) return
          const now = viewport()
          const barOnly =
            touch && now.width === laidOut.width && Math.abs(now.height - laidOut.height) < ADDRESS_BAR_SLACK
          if (force || !barOnly) layOutAgain()
        }, FROZEN_RESIZE_DELAY)
      }
      const onResize = () => schedule(false)
      const onTurn = () => schedule(true)
      window.addEventListener('resize', onResize)
      window.addEventListener('orientationchange', onTurn)
      // Late fonts change sizes the tweens measured (tap positions).
      document.fonts?.ready.then(() => {
        if (live) layOutAgain()
      })

      return () => {
        live = false
        clearTimeout(timer)
        gsap.killTweensOf(tl)
        window.removeEventListener('resize', onResize)
        window.removeEventListener('orientationchange', onTurn)
        stopRail()
        applyState(STILL_TIME, els, text)
        els.caps.removeAttribute('aria-hidden')
        root.removeAttribute('data-frozen')
        root.removeAttribute('data-staged')
        context.ignore(restoreServerState)
      }
    })
  }

  return () => mm.revert()
}
