'use client'

import { useEffect, useRef, type ReactNode } from 'react'

/**
 * Sections below the home page's scene rise into place once as they scroll into view (prototype
 * 1911-1918: the .rv-up rises and the closing headline; the class cards follow the scroll in
 * fan-scroll.tsx). Marked elements (`data-reveal`, see reveal.ts) below the fold at mount wait as
 * "pending" and turn "in" when their top passes their start line (90% of the screen height, or
 * `data-reveal-start`). Anything already on screen, a browser without IntersectionObserver, and
 * reduced motion are left alone. The wrapper is display: contents.
 */
export function RevealOnScroll({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const root = ref.current
    if (!root || typeof IntersectionObserver === 'undefined') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const fold = window.innerHeight
    const pending = [...root.querySelectorAll<HTMLElement>('[data-reveal]')].filter(
      (el) => el.getBoundingClientRect().top > fold,
    )
    if (pending.length === 0) return
    for (const el of pending) el.dataset.reveal = 'pending'

    // One observer per start line: the element turns "in" once its top is above it.
    const observers = new Map<number, IntersectionObserver>()
    for (const el of pending) {
      const start = Number(el.dataset.revealStart) || 90
      let observer = observers.get(start)
      if (!observer) {
        const io: IntersectionObserver = new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (!entry.isIntersecting) continue
              const target = entry.target as HTMLElement
              target.dataset.reveal = 'in'
              io.unobserve(target)
            }
          },
          { rootMargin: `0px 0px -${100 - start}% 0px` },
        )
        observer = io
        observers.set(start, io)
      }
      observer.observe(el)
    }

    return () => {
      for (const observer of observers.values()) observer.disconnect()
      for (const el of pending) el.dataset.reveal = ''
    }
  }, [])

  return (
    <div ref={ref} className="contents">
      {children}
    </div>
  )
}
