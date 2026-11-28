import type { gsap } from 'gsap'
import { addTapTime } from './taps'
import type { StageEls } from './types'

/** An element's offset inside one of its offset-parent ancestors (layout read: tween setup only). */
export function offsetWithin(el: HTMLElement, ancestor: HTMLElement): { x: number; y: number } {
  let x = 0
  let y = 0
  let node: Element | null = el
  while (node instanceof HTMLElement && node !== ancestor) {
    x += node.offsetLeft
    y += node.offsetTop
    node = node.offsetParent
  }
  return { x, y }
}

/**
 * Writes text only when it changed. When the element holds a single text node (as React rendered
 * it), that node is updated in place, so React's own node stays in the document.
 */
export function setText(el: Element, value: string): void {
  const only = el.childNodes.length === 1 ? el.firstChild : null
  if (only && only.nodeType === Node.TEXT_NODE) {
    if (only.nodeValue !== value) only.nodeValue = value
  } else if (el.textContent !== value) {
    el.textContent = value
  }
}

export function setAttr(el: Element, name: string, value: string): void {
  if (el.getAttribute(name) !== value) el.setAttribute(name, value)
}

/** True while t is inside any [at - before, at + after) window. */
export function inWindows(t: number, times: readonly number[], before: number, after: number): boolean {
  return times.some((at) => t >= at - before && t < at + after)
}

/** A CSS custom property's value on the scene root (tokens from globals.css). */
export function cssVar(el: Element, name: string): string {
  return getComputedStyle(el).getPropertyValue(name).trim()
}

/**
 * Captions fade with opacity alone (not autoAlpha), so all of them stay in the accessibility tree
 * as real text in reading order; the caption layer takes no pointer events.
 */
export function captionIn(tl: gsap.core.Timeline, el: HTMLElement, at: number, duration = 0.5): void {
  tl.to(el, { opacity: 1, y: 0, duration, ease: 'power2.out' }, at)
}

export function captionOut(tl: gsap.core.Timeline, el: HTMLElement, at: number): void {
  tl.to(el, { opacity: 0, y: -18, duration: 0.35, ease: 'power2.in' }, at)
}

/**
 * A finger tap on the phone at `el`, `fx` across its width. The time is recorded (taps.ts), and
 * `applyState` shows the tap mark only around it, so nothing else needs editing for a new tap.
 */
export function tapAt(tl: gsap.core.Timeline, els: StageEls, el: HTMLElement, at: number, fx: number): void {
  addTapTime(els.tap, at)
  const px = () => offsetWithin(el, els.glass).x + el.offsetWidth * fx - 15
  const py = () => offsetWithin(el, els.glass).y + el.offsetHeight / 2 - 15
  tl.set(els.tap, { x: px, y: py }, at - 0.02)
    .fromTo(
      els.tap,
      { scale: 0.5, autoAlpha: 0 },
      { scale: 1, autoAlpha: 1, duration: 0.1, ease: 'power2.out', immediateRender: false },
      at,
    )
    .to(els.tap, { scale: 1.35, autoAlpha: 0, duration: 0.25, ease: 'power1.out' }, at + 0.12)
}
