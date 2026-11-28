import type { gsap } from 'gsap'
import { addMarkTime } from './taps'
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

/** Adds or removes a class only when it changes. */
export function toggle(el: Element, name: string, on: boolean): void {
  if (el.classList.contains(name) !== on) el.classList.toggle(name, on)
}

/** Writes one inline style property only when it changes (the markup sets the still value). */
export function setStyle(el: HTMLElement, name: 'width', value: string): void {
  if (el.style[name] !== value) el.style[name] = value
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
  addMarkTime(els.tap, at)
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

/**
 * A pulse of data along the wire between the phone and the laptop, toward the laptop or back. The
 * time is recorded (taps.ts) and `applyState` shows the pulse only around it.
 */
export function pulseAt(tl: gsap.core.Timeline, els: StageEls, at: number, toLaptop: boolean): void {
  addMarkTime(els.wirePulse, at)
  tl.set(els.wirePulse, { autoAlpha: 1 }, at - 0.01)
    .fromTo(
      els.wirePulse,
      { strokeDashoffset: toLaptop ? 0.3 : -1.3 },
      { strokeDashoffset: toLaptop ? -1.3 : 0.3, duration: 0.24, ease: 'none', immediateRender: false },
      at,
    )
    .set(els.wirePulse, { autoAlpha: 0 }, at + 0.25)
}

/**
 * The lecturer's cursor comes onto the laptop's screen from near its bottom and stops on `el`
 * (prototype `cursorIn`). Show it with a `.live` window in applyState.
 */
export function cursorTo(tl: gsap.core.Timeline, els: StageEls, el: HTMLElement, at: number): void {
  const screen = els.laptopScreen
  tl.fromTo(
    els.cursor,
    { x: () => screen.offsetWidth * 0.5, y: () => screen.offsetHeight * 0.94, autoAlpha: 0 },
    {
      x: () => offsetWithin(el, screen).x + el.offsetWidth * 0.6,
      y: () => offsetWithin(el, screen).y + el.offsetHeight * 0.5,
      autoAlpha: 1,
      duration: 0.42,
      ease: 'power2.inOut',
      immediateRender: false,
    },
    at,
  )
}

/** A click of a cursor (the laptop's or a card's): it presses in and back (prototype `click`). */
export function clickAt(tl: gsap.core.Timeline, cursor: Element, at: number): void {
  tl.to(cursor, { scale: 0.8, duration: 0.08, ease: 'power2.out' }, at).to(cursor, { scale: 1, duration: 0.1 }, at + 0.08)
}
