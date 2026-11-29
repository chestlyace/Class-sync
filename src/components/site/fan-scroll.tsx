'use client'

import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useEffect, useRef, type ReactNode } from 'react'
import { reportSiteError } from './report-error'

/**
 * The schools band's class cards open like a hand of cards as the band scrolls through the screen,
 * following the scroll (prototype: gsap.fromTo('.fan-card', …, { scrollTrigger: { trigger: '.fan',
 * start: 'top 88%', end: 'top 38%', scrub: 0.6 } })). The cards' CSS holds the open fan, which is
 * what the server render, JavaScript off and reduced motion show; the tween only runs when motion
 * is allowed, and reverting it clears the inline styles back to that.
 * `children` are the cards (`[data-fan-card]`), in order; the middle one is card 2.
 */
export function FanScroll({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const fan = ref.current
    if (!fan) return
    gsap.registerPlugin(ScrollTrigger)
    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', (context) => {
      try {
        const cards = fan.querySelectorAll<HTMLElement>('[data-fan-card]')
        gsap.fromTo(
          cards,
          { x: 0, y: 0, rotation: 0 },
          {
            x: (i: number) => (i - 2) * 46,
            y: (i: number) => Math.abs(i - 2) * 14,
            rotation: (i: number) => (i - 2) * 9,
            ease: 'none',
            scrollTrigger: { trigger: fan, start: 'top 88%', end: 'top 38%', scrub: 0.6 },
          },
        )
      } catch (error) {
        // The cards' CSS holds the open fan: revert whatever was made (once this setup has
        // returned to gsap) and leave them that way.
        reportSiteError(error)
        queueMicrotask(() => context.revert())
      }
    })
    return () => mm.revert()
  }, [])

  return (
    <div ref={ref} aria-hidden="true" className={className}>
      {children}
    </div>
  )
}
