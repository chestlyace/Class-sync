import { gsap } from 'gsap'
import { captionIn, captionOut, cssVar, tapAt } from './helpers'
import type { Chapter } from './types'

/**
 * 08:00, check-in (timeline 0 to 10). The hero steps aside, the projector and the phone face you,
 * the code is typed, she is checked in, and the room fills. Times are the prototype's.
 */
export const checkIn: Chapter = (tl, els, layout) => {
  const { projector, phone, captions } = els
  const accent = () => cssVar(els.root, '--site-accent')

  gsap.set([projector, phone], { xPercent: -50, yPercent: -50, transformPerspective: 1400 })
  gsap.set(els.typedKeys, { autoAlpha: 0 })
  gsap.set(els.checkedIn, { autoAlpha: 0, y: 10 })
  gsap.set(Object.values(captions), { opacity: 0, y: 18 })
  gsap.set(els.seats, { opacity: 0, y: 36 })
  // Seats light up through --on (scene.css), so their colours follow the theme.
  gsap.set(els.seatsOn, { '--on': 0 })
  gsap.set([els.rail, els.clock], { autoAlpha: 0 })
  gsap.set(els.tick, { strokeDashoffset: 1 })

  // 0 → 1 hold. 1 → 3: the hero steps aside, projector and phone face you.
  tl.fromTo(
    projector,
    {
      x: () => layout.p0.x,
      y: () => layout.p0.y,
      scale: () => layout.p0.s,
      rotationY: () => layout.p0.ry,
      rotationX: () => layout.p0.rx,
    },
    { x: () => layout.p1.x, y: () => layout.p1.y, scale: () => layout.p1.s, rotationY: 0, rotationX: 0, duration: 2 },
    1,
  ).fromTo(
    phone,
    {
      x: () => layout.f0.x,
      y: () => layout.f0.y,
      scale: () => layout.f0.s,
      rotationY: () => layout.f0.ry,
      rotationX: () => layout.f0.rx,
      rotation: () => layout.f0.rz,
    },
    {
      x: () => layout.f1.x,
      y: () => layout.f1.y,
      scale: () => layout.f1.s,
      rotationY: 0,
      rotationX: 0,
      rotation: 0,
      duration: 2,
    },
    1,
  )
  if (els.copy) tl.to(els.copy, { y: -70, autoAlpha: 0, duration: 0.9, ease: 'power2.in' }, 1)
  tl.to(els.cue, { autoAlpha: 0, duration: 0.4 }, 1).to([els.rail, els.clock], { autoAlpha: 1, duration: 0.6 }, 1.8)
  captionIn(tl, captions.codeUp, 2.2, 0.6)

  // 3 → 5: the code is typed, letter by letter.
  captionOut(tl, captions.codeUp, 3)
  captionIn(tl, captions.typeIn, 3.3)
  els.codeGlyphs.forEach((g, i) => {
    const at = 3.2 + i * 0.28
    tl.to(g, { color: accent, y: -10, duration: 0.14, ease: 'power2.out' }, at)
      .to(g, { y: 0, duration: 0.2, ease: 'power2.in' }, at + 0.14)
      .to(els.typedKeys[i], { autoAlpha: 1, duration: 0.05 }, at + 0.12)
  })

  // 5 → 6.2: press, checked in, the count on the projector goes up.
  tl.to(els.checkInButton, { scale: 0.95, duration: 0.2, ease: 'power2.out' }, 5)
    .to(els.checkInButton, { scale: 1, duration: 0.2 }, 5.2)
    .to(els.checkInForm, { autoAlpha: 0, y: -10, duration: 0.3, ease: 'power2.in' }, 5.4)
    .to(els.checkedIn, { autoAlpha: 1, y: 0, duration: 0.4, ease: 'power2.out' }, 5.6)
    .to(els.tick, { strokeDashoffset: 0, duration: 0.5, ease: 'power2.out' }, 5.7)
    .to(els.countRoll, { yPercent: -50, duration: 0.5, ease: 'power3.inOut' }, 5.7)
  captionOut(tl, captions.typeIn, 5.3)
  captionIn(tl, captions.present, 5.6)
  tl.to(els.railFill, { scaleX: 0.09, duration: 4.4, ease: 'none' }, 1.8)
  tapAt(tl, els, els.checkInButton, 4.97, 0.5)

  // 7 → 9: step back and watch the room fill.
  tl.to(projector, { x: () => layout.p4.x, y: () => layout.p4.y, scale: () => layout.p4.s, duration: 1.4 }, 7)
    .to(phone, { x: () => layout.f4.x, y: () => layout.f4.y, scale: () => layout.f4.s, duration: 1.4 }, 7)
  captionOut(tl, captions.present, 7)
  tl.to(els.seats, { opacity: 1, y: 0, duration: 0.8, ease: 'power2.out' }, 7.5)
    .to(els.seatsOn, { '--on': 1, duration: 0.25, ease: 'power1.out', stagger: { each: 0.03, from: 'random' } }, 7.9)
    .to(els.railFill, { scaleX: 0.17, duration: 2, ease: 'none' }, 7)
    // The clock steps out while the room fills; the test chapter brings it back at 11.2.
    .to(els.clock, { autoAlpha: 0, duration: 0.3 }, 7)
    .to({}, { duration: 0.8 }, 9.2)
}
