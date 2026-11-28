import { gsap } from 'gsap'
import { onLaptop, wireGeometry } from '../layout'
import { LAPTOP_SCREEN, LAPTOP_SCREEN_WIDTH } from '../stage/laptop-geometry'
import { captionIn, captionOut, offsetWithin, pulseAt, tapAt } from './helpers'
import type { Chapter } from './types'

/**
 * When the laptop starts to come in. A page whose window ends before it (the home page) never
 * shows the laptop, so it does not load the photo (class-scene.tsx).
 */
export const LAPTOP_IN = 10.55

/**
 * 08:20, the test (timeline 10 to 19.9). The room empties and the projector rolls up, the
 * lecturer's laptop comes in and starts the test, she answers on her phone (every answer reaches
 * the laptop along the wire), loses the network and gets it back, glances at another app, and
 * hands in. Times are the prototype's. Returns what lays the wire out for the viewport.
 */
export const test: Chapter = (tl, els, layout) => {
  const { phone, laptop, captions, cursor, startButton, testApp, otherApp } = els
  const screen = els.laptopScreen
  const f1s = () => layout.f1.s

  gsap.set(laptop, { xPercent: -50, yPercent: -50 })
  gsap.set(otherApp, { xPercent: -125, scale: 0.8 })
  gsap.set(els.wirePulse, { autoAlpha: 0 })
  gsap.set(testApp, { autoAlpha: 0 })

  // 10 → 12.3: the projector screen rolls up, the lecturer's laptop comes in, the phone opens the
  // test, and the lecturer's cursor presses Start test.
  tl.to(els.seats, { opacity: 0, y: -24, duration: 0.5, ease: 'power2.in' }, 10)
    .to(els.projectorSheet, { yPercent: -101, duration: 0.7, ease: 'power2.in' }, 10)
    .to(els.projectorPull, { y: () => -els.projectorSheet.offsetHeight, duration: 0.7, ease: 'power2.in' }, 10)
    .to(els.projector, { autoAlpha: 0, duration: 0.35 }, 10.65)
    .to(els.clock, { autoAlpha: 1, duration: 0.4 }, 11.2)
    .to(
      phone,
      { x: () => layout.f1.x, y: () => layout.f1.y, scale: () => f1s() * 0.94, rotationY: -10, duration: 1.3 },
      10.3,
    )
    .set(testApp, { autoAlpha: 1 }, 10.58)
    .fromTo(testApp, { yPercent: 100 }, { yPercent: 0, duration: 0.45, ease: 'power3.out', immediateRender: false }, 10.6)
    .set(els.checkInApp, { autoAlpha: 0 }, 11.15)
    // the laptop slides in and its screen wakes
    .fromTo(
      laptop,
      { x: () => layout.l0.x, y: () => layout.l0.y, scale: 0.94, rotation: -6 },
      { x: () => layout.l1.x, y: () => layout.l1.y, scale: 1.02, rotation: 0, duration: 1.2, ease: 'power3.out' },
      LAPTOP_IN,
    )
    .fromTo(els.laptopDark, { opacity: 1 }, { opacity: 0, duration: 0.45, ease: 'power1.out' }, 11.0)
    // the lecturer's cursor goes to Start test and clicks
    .fromTo(
      cursor,
      { x: () => screen.offsetWidth * 0.46, y: () => screen.offsetHeight * 0.82, autoAlpha: 0 },
      {
        x: () => offsetWithin(startButton, screen).x + startButton.offsetWidth * 0.55,
        y: () => offsetWithin(startButton, screen).y + startButton.offsetHeight * 0.5,
        autoAlpha: 1,
        duration: 0.42,
        ease: 'power2.inOut',
      },
      11.4,
    )
    .to(cursor, { scale: 0.8, duration: 0.1, ease: 'power2.out' }, 11.84)
    .to(cursor, { scale: 1, duration: 0.12 }, 11.96)
    .to(startButton, { scale: 0.93, duration: 0.14, ease: 'power2.out' }, 11.84)
    .to(startButton, { scale: 1, duration: 0.14 }, 11.98)
    .to(cursor, { autoAlpha: 0, duration: 0.3 }, 12.3)
    .fromTo(els.wireBase, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.45, ease: 'power1.inOut' }, 11.7)
    // attention moves to the phone while she answers
    .to(laptop, { scale: 0.96, duration: 0.7 }, 12.45)
    .to(phone, { scale: () => f1s() * 1.03, rotationY: 0, duration: 0.7 }, 12.45)
    // question 4 slides out, question 5 slides in
    .to(els.questionBody, { x: -16, autoAlpha: 0, duration: 0.12, ease: 'power2.in' }, 14.12)
    .fromTo(
      els.questionBody,
      { x: 16, autoAlpha: 0 },
      { x: 0, autoAlpha: 1, duration: 0.2, ease: 'power2.out', immediateRender: false },
      14.26,
    )
    // she switches to another app, then comes back
    .to(testApp, { scale: 0.8, x: 22, y: 22, borderRadius: 26, duration: 0.3, ease: 'power2.out' }, 15.75)
    .fromTo(
      otherApp,
      { xPercent: -125 },
      { xPercent: -76, duration: 0.3, ease: 'power2.out', immediateRender: false },
      15.75,
    )
    .to(laptop, { scale: 1.02, duration: 0.5 }, 15.8)
    .to(phone, { scale: () => f1s() * 0.95, rotationY: -9, duration: 0.5 }, 15.8)
    .to(testApp, { scale: 1, x: 0, y: 0, borderRadius: 38, duration: 0.3, ease: 'power2.out' }, 16.45)
    .to(otherApp, { xPercent: -125, duration: 0.3, ease: 'power2.in' }, 16.45)
    .to(laptop, { scale: 0.96, duration: 0.5 }, 16.6)
    .to(phone, { scale: () => f1s() * 1.03, rotationY: 0, duration: 0.5 }, 16.6)
    // handed in: both screens share the stage
    .to(laptop, { scale: 1, duration: 0.6 }, 17.8)
    .to(phone, { scale: () => f1s(), rotationY: -5, duration: 0.6 }, 17.8)
    .to(els.railFill, { scaleX: 0.34, duration: 8.5, ease: 'none' }, 10.5)
    .to({}, { duration: 1.6 }, 18.3)

  // Her answers, and what reaches the laptop.
  pulseAt(tl, els, 12.02, false)
  tapAt(tl, els, els.options[1], 13.04, 0.28)
  pulseAt(tl, els, 13.2, true)
  tapAt(tl, els, els.options[2], 14.44, 0.28)
  pulseAt(tl, els, 14.98, true)
  pulseAt(tl, els, 15.22, true)
  pulseAt(tl, els, 15.86, true)
  tapAt(tl, els, els.nextButton, 17.56, 0.5)
  pulseAt(tl, els, 17.72, true)

  captionIn(tl, captions.startRoom, 11.3)
  captionOut(tl, captions.startRoom, 12.7)
  captionIn(tl, captions.saved, 12.95)
  captionOut(tl, captions.saved, 13.7)
  captionIn(tl, captions.offline, 13.95)
  captionOut(tl, captions.offline, 15.45)
  captionIn(tl, captions.exitLogged, 15.7)
  captionOut(tl, captions.exitLogged, 17.4)
  captionIn(tl, captions.mcqMarks, 17.75)

  // The link from the phone to her row on the laptop, wherever that lands on the photo's screen
  // (wide layout only; the narrow layout has no wire).
  return () => {
    if (!layout.wide) return
    const row = els.liveRows[0]
    const rowY = offsetWithin(row, screen).y + row.offsetHeight / 2
    const end = onLaptop(layout.viewport, layout.l1, laptop.offsetWidth, LAPTOP_SCREEN.project(LAPTOP_SCREEN_WIDTH, rowY))
    const { d, tag } = wireGeometry(layout, { x: end.x + 26, y: end.y })
    els.wireBase.setAttribute('d', d)
    els.wirePulse.setAttribute('d', d)
    els.wireTag.style.left = `${tag.x}px`
    els.wireTag.style.top = `${tag.y}px`
  }
}
