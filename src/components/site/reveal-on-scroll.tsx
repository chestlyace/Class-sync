'use client'

import { useEffect, useRef, type ReactNode } from 'react'

/**
 * Sections below the home page's scene rise into place once as they scroll into view (prototype:
 * the .rv-up rises, the class cards fanning out, the closing headline). Marked elements
 * (`data-reveal`, see reveal.ts) below the fold at mount wait as "pending" and turn "in" when 10%
 * of the screen above the bottom edge reaches them. Anything already on screen, a browser without
 * IntersectionObserver, and reduced motion are left alone. The wrapper is display: contents.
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

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          const el = entry.target as HTMLElement
          el.dataset.reveal = 'in'
          observer.unobserve(el)
        }
      },
      { rootMargin: '0px 0px -10% 0px' },
    )
    for (const el of pending) observer.observe(el)

    return () => {
      observer.disconnect()
      for (const el of pending) el.dataset.reveal = ''
    }
  }, [])

  return (
    <div ref={ref} className="contents">
      {children}
    </div>
  )
}
