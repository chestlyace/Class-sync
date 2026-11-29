import { gsap } from 'gsap'
import { notesAt, questionsFrom, questionsTo } from '../layout'
import { captionIn, captionOut, clickAt, cursorTo, tapAt } from './helpers'
import type { Chapter } from './types'

/**
 * After class, revision (timeline 37.5 to 46.6). The lecturer turns the ended test into practice
 * and its questions fly to her phone; she practises (it never counts), gets one wrong and sees
 * why; her notes open beside the phone and a search finds the words in them; then both devices
 * are back, ready for the next class. Times are the prototype's.
 */
export const revision: Chapter = (tl, els, layout) => {
  const { phone, laptop, captions } = els
  const { notesCard: card, notesCardIn: cardIn, questions } = els.revision
  const f1s = () => layout.f1.s
  const at = () => notesAt(layout, cardIn.offsetHeight)
  // The notes card rises from the phone in the middle of the stage.
  const fromPhoneX = () => layout.viewport.width / 2 + layout.fMidX

  gsap.set(card, { xPercent: -50, transformOrigin: '50% 0%' })
  gsap.set(questions, { xPercent: -50, yPercent: -50 })
  // Each question shows from its own start: before it, it must not sit unplaced at the stage's top
  // left while the first one already flies (the prototype left the later two visible there).
  gsap.set(questions, { autoAlpha: 0 })

  captionOut(tl, captions.excel, 37.5)
  tl.to(els.ca.excel, { autoAlpha: 0, scale: 0.8, duration: 0.3, ease: 'power2.in' }, 37.5)
    .to(els.railFill, { scaleX: 0.84, duration: 8.4, ease: 'none' }, 37.6)
    .to(els.cursor, { autoAlpha: 0, duration: 0.25 }, 38.6)
    // the phone takes the stage for practice
    .to(els.wire, { autoAlpha: 0, duration: 0.3 }, 39.4)
    .to(laptop, { x: () => layout.lBackX, scale: 0.86, duration: 1.0 }, 39.5)
    .to(phone, { x: () => layout.fMidX, scale: () => f1s() * (layout.wide ? 1.05 : 1), rotationY: 0, duration: 1.0 }, 39.5)
    // her notes open beside the phone
    .fromTo(
      card,
      { x: fromPhoneX, y: () => at().y + 120, scale: () => at().s * 0.5, autoAlpha: 0 },
      {
        x: () => at().x,
        y: () => at().y,
        scale: () => at().s,
        autoAlpha: 1,
        duration: 0.6,
        ease: 'power3.out',
        immediateRender: false,
      },
      42.3,
    )
    .to(card, { scale: () => at().s * 0.5, x: fromPhoneX, autoAlpha: 0, duration: 0.4, ease: 'power2.in' }, 44.6)
    // both devices again
    .to(laptop, { x: () => layout.l1.x, scale: 1, duration: 0.9 }, 44.9)
    .to(phone, { x: () => layout.f1.x, scale: () => f1s(), rotationY: -5, duration: 0.9 }, 44.9)
    .to(els.wire, { autoAlpha: 1, duration: 0.3 }, 45.6)
    .to({}, { duration: 1.0 }, 45.6)
  // Three questions fly from the laptop to her phone.
  questions.forEach((el, i) => {
    const t0 = 38.4 + i * 0.14
    tl.fromTo(
      el,
      {
        x: () => questionsFrom(layout, laptop.offsetWidth).x,
        y: () => questionsFrom(layout, laptop.offsetWidth).y + i * 14,
        scale: 0.6,
        rotation: -8 + i * 7,
        autoAlpha: 0,
      },
      {
        x: () => questionsTo(layout).x,
        y: () => questionsTo(layout).y,
        scale: 0.9,
        rotation: 0,
        autoAlpha: 1,
        duration: 0.55,
        ease: 'power2.inOut',
        immediateRender: false,
      },
      t0,
    ).to(el, { autoAlpha: 0, scale: 0.5, duration: 0.12 }, t0 + 0.56)
  })
  // On a phone the phone steps down out of the notes' way, and back.
  if (!layout.wide) {
    tl.to(phone, { y: () => layout.viewport.height * 0.4, duration: 0.7 }, 42.2).to(
      phone,
      { y: () => layout.f1.y, duration: 0.6 },
      44.6,
    )
  }
  // Turn into practice; she answers on her phone.
  cursorTo(tl, els, els.revision.practiceButton, 37.9)
  clickAt(tl, els.cursor, 38.28)
  tapAt(tl, els, els.revision.options[0], 40.9, 0.3)

  captionIn(tl, captions.becomesPractice, 38.2)
  captionOut(tl, captions.becomesPractice, 39.5)
  captionIn(tl, captions.neverCounts, 40.0)
  captionOut(tl, captions.neverCounts, 42.0)
  captionIn(tl, captions.notesByTopic, 42.2)
  captionOut(tl, captions.notesByTopic, 44.6)
  captionIn(tl, captions.nextClass, 44.9)
}
