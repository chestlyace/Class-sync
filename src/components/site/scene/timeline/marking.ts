import { gsap } from 'gsap'
import { CARD_WIDTH, cardAtLaptop, onPhone } from '../layout'
import { captionIn, captionOut, clickAt, cursorTo, offsetWithin, pulseAt, tapAt } from './helpers'
import type { Chapter } from './types'

/**
 * 09:00, marking (timeline 19.9 to 29.4). Her short answer lifts off her phone as a card and lands
 * in front of the laptop, at reading size; it is checked against the guide, the suggested mark is
 * stamped on, the lecturer writes a comment and confirms, and the card goes back into the laptop.
 * Then the lecturer releases the results and her phone gets them. Times are the prototype's.
 */
export const marking: Chapter = (tl, els, layout) => {
  const { phone, laptop, captions, answerCard: card, answerCardIn: cardIn, cardCursor: acur } = els
  const f1s = () => layout.f1.s

  // Where the card starts: over the answer on her phone, at the phone's size.
  const fromPhone = () => {
    const s = f1s() * 0.97
    const view = els.answerView
    const o = offsetWithin(view, els.glass)
    const at = onPhone(layout.viewport, layout.f1, s, o.x + view.offsetWidth / 2, o.y)
    return { x: at.x, y: at.y, s: (view.offsetWidth * s) / CARD_WIDTH }
  }
  // Where it lands: in front of the laptop's screen, at reading size.
  const atLaptop = () => cardAtLaptop(layout, laptop.offsetWidth, cardIn.offsetHeight)
  // The card shows only its top (whose answer, the question and the answer) until it opens.
  const shut = () =>
    `inset(0% 0% ${(100 * (1 - els.answerMore.offsetTop / cardIn.offsetHeight)).toFixed(2)}% 0% round 20px)`
  const open = 'inset(0% 0% 0% 0% round 20px)'
  // A point on the card, for its cursor.
  const ax = (el: HTMLElement, fx: number) => () => offsetWithin(el, cardIn).x + el.offsetWidth * fx
  const ay = (el: HTMLElement, fy: number) => () => offsetWithin(el, cardIn).y + el.offsetHeight * fy

  gsap.set(card, { xPercent: -50, transformOrigin: '50% 0%' })
  gsap.set([els.suggestion, els.comment, els.cardActions], { autoAlpha: 0 })

  captionOut(tl, captions.mcqMarks, 19.9)
  // The card's clip is measured on the timeline (just before the card shows), so a re-layout
  // measures it again; the prototype set it once at build.
  tl.set(cardIn, { clipPath: shut }, 20.9)
    .to(phone, { scale: () => f1s() * 0.97, rotationY: 0, duration: 0.6 }, 19.95)
    .to(laptop, { scale: 0.97, duration: 0.6 }, 19.95)
    .to(els.railFill, { scaleX: 0.5, duration: 8.4, ease: 'none' }, 20.3)
    // her answer lifts off the phone and lands in front of the laptop
    .fromTo(
      card,
      { x: () => fromPhone().x, y: () => fromPhone().y, scale: () => fromPhone().s, rotation: 0, autoAlpha: 1 },
      {
        x: () => atLaptop().x,
        y: () => atLaptop().y,
        scale: () => atLaptop().s,
        rotation: 0,
        autoAlpha: 1,
        duration: 1.0,
        ease: 'power2.inOut',
        immediateRender: false,
      },
      21.0,
    )
    .to(card, { rotation: -5, duration: 0.5, ease: 'power1.out' }, 21.0)
    .to(card, { rotation: 0, duration: 0.5, ease: 'power1.inOut' }, 21.5)
    .to(els.answerWho, { rotationX: 90, duration: 0.1, ease: 'power1.in' }, 21.36)
    .to(els.answerWho, { rotationX: 0, duration: 0.16, ease: 'power1.out' }, 21.47)
    .fromTo(cardIn, { clipPath: shut }, { clipPath: open, duration: 0.6, ease: 'power2.inOut', immediateRender: false }, 21.65)
    // the suggested mark is stamped on, then the lecturer writes a comment and confirms
    .fromTo(
      els.suggestion,
      { scale: 1.5, rotation: -6, autoAlpha: 0 },
      { scale: 1, rotation: 0, autoAlpha: 1, duration: 0.28, ease: 'power3.out', immediateRender: false },
      23.1,
    )
    .fromTo(
      [els.comment, els.cardActions],
      { y: 10, autoAlpha: 0 },
      { y: 0, autoAlpha: 1, duration: 0.3, stagger: 0.08, ease: 'power2.out', immediateRender: false },
      23.4,
    )
    .fromTo(
      acur,
      { x: () => cardIn.offsetWidth * 0.82, y: () => cardIn.offsetHeight * 0.96, autoAlpha: 0 },
      {
        x: ax(els.commentBox, 0.3),
        y: ay(els.commentBox, 0.5),
        autoAlpha: 1,
        duration: 0.26,
        ease: 'power2.inOut',
        immediateRender: false,
      },
      23.7,
    )
    .to(acur, { x: ax(els.cardConfirm, 0.6), y: ay(els.cardConfirm, 0.5), duration: 0.28, ease: 'power2.inOut' }, 24.95)
    .to(acur, { autoAlpha: 0, duration: 0.2 }, 25.42)
    // the card goes back into the laptop
    .to(
      card,
      { scale: () => atLaptop().s * 0.45, y: () => atLaptop().y + 70, autoAlpha: 0, duration: 0.55, ease: 'power2.in' },
      25.65,
    )
    .to(laptop, { scale: 1, duration: 0.6 }, 26.0)
    .to(phone, { scale: () => f1s(), rotationY: -5, duration: 0.6 }, 26.0)
    .to(els.cursor, { autoAlpha: 0, duration: 0.25 }, 27.5)
    .to({}, { duration: 1.0 }, 28.4)
  // On a phone the phone steps down out of the card's way, and back.
  if (!layout.wide) {
    tl.to(phone, { y: () => layout.viewport.height * 0.36, duration: 0.8 }, 21.5).to(
      phone,
      { y: () => layout.f1.y, duration: 0.7 },
      25.8,
    )
  }
  clickAt(tl, acur, 23.96)
  clickAt(tl, acur, 25.25)
  // Release results, and her phone hears about it.
  cursorTo(tl, els, els.releaseButton, 26.7)
  clickAt(tl, els.cursor, 27.15)
  pulseAt(tl, els, 27.25, false)
  tapAt(tl, els, els.net, 28.12, 0.5)

  captionIn(tl, captions.answerReaches, 21.2)
  captionOut(tl, captions.answerReaches, 22.0)
  captionIn(tl, captions.againstGuide, 22.2)
  captionOut(tl, captions.againstGuide, 23.5)
  captionIn(tl, captions.youDecide, 23.7)
  captionOut(tl, captions.youDecide, 25.6)
  captionIn(tl, captions.releaseReady, 26.4)
}
