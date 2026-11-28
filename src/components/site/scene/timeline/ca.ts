import { gsap } from 'gsap'
import { cardAtLaptop, excelAt, onCard, onPhone, widthScale } from '../layout'
import { captionIn, captionOut, clickAt, cursorTo, offsetWithin } from './helpers'
import type { Chapter } from './types'

/**
 * 09:10, the CA (timeline 29.4 to 37.5). Her CA card rises out of the laptop, her released 16 / 20
 * flies off her phone onto its Tests line and the total adds itself up; the lecturer taps +1 for
 * her participation. Back in the laptop, the whole class shows, the student who is slipping comes
 * up, and the CA goes to Excel in one click. Times are the prototype's.
 */
export const ca: Chapter = (tl, els, layout) => {
  const { phone, laptop, captions } = els
  const { card, cardIn, chip, slip, excel, plus, cursor: acur } = els.ca
  const tests = els.ca.rows[2]
  const f1s = () => layout.f1.s

  // Where the card stands in front of the laptop, at reading size (prototype `caAt`).
  const at = () => cardAtLaptop(layout, laptop.offsetWidth, cardIn.offsetHeight)
  // The flying mark starts on her released mark on the phone and lands on her Tests line.
  const chipFrom = () => {
    const mark = els.ca.resultMark
    const o = offsetWithin(mark, els.glass)
    return onPhone(layout.viewport, layout.f1, f1s(), o.x + 62, o.y + mark.offsetHeight / 2)
  }
  const chipTo = () => {
    const o = offsetWithin(tests, cardIn)
    return onCard(at(), o.x + tests.offsetWidth * 0.5, o.y + tests.offsetHeight * 0.35)
  }
  // A point on the card, for its cursor.
  const bx = (el: HTMLElement, fx: number) => () => offsetWithin(el, cardIn).x + el.offsetWidth * fx
  const by = (el: HTMLElement, fy: number) => () => offsetWithin(el, cardIn).y + el.offsetHeight * fy

  gsap.set([card, slip], { xPercent: -50, transformOrigin: '50% 0%' })
  gsap.set([chip, excel], { xPercent: -50, yPercent: -50 })

  captionOut(tl, captions.releaseReady, 29.4)
  tl.to(els.railFill, { scaleX: 0.67, duration: 7.4, ease: 'none' }, 29.6)
    .to(laptop, { scale: 0.97, duration: 0.5 }, 29.7)
    // her CA card rises out of the laptop
    .fromTo(
      card,
      { x: () => at().x, y: () => at().y + 70, scale: () => at().s * 0.5, autoAlpha: 0 },
      {
        x: () => at().x,
        y: () => at().y,
        scale: () => at().s,
        autoAlpha: 1,
        duration: 0.6,
        ease: 'power3.out',
        immediateRender: false,
      },
      29.7,
    )
    // her 16 / 20 leaves the phone and lands on the Tests line
    .fromTo(
      chip,
      { x: () => chipFrom().x, y: () => chipFrom().y, scale: 1.25, autoAlpha: 1 },
      {
        x: () => chipTo().x,
        y: () => chipTo().y,
        scale: 0.8,
        autoAlpha: 1,
        duration: 0.7,
        ease: 'power2.inOut',
        immediateRender: false,
      },
      30.4,
    )
    // one tap of +1 for participation
    .fromTo(
      acur,
      { x: () => cardIn.offsetWidth * 0.82, y: () => cardIn.offsetHeight * 0.98, autoAlpha: 0 },
      { x: bx(plus, 0.5), y: by(plus, 0.6), autoAlpha: 1, duration: 0.26, ease: 'power2.inOut', immediateRender: false },
      32.9,
    )
    .to(acur, { autoAlpha: 0, duration: 0.2 }, 33.45)
    // back into the laptop, which now shows the whole class
    .to(card, { scale: () => at().s * 0.45, y: () => at().y + 70, autoAlpha: 0, duration: 0.5, ease: 'power2.in' }, 33.8)
    .to(laptop, { scale: 1, duration: 0.5 }, 34.2)
    .fromTo(
      slip,
      { x: () => at().x, y: () => at().y + 190, scale: 0.6, autoAlpha: 0 },
      {
        x: () => at().x,
        y: () => at().y + 120,
        scale: () => widthScale(layout.viewport),
        autoAlpha: 1,
        duration: 0.45,
        ease: 'power3.out',
        immediateRender: false,
      },
      34.35,
    )
    .to(slip, { autoAlpha: 0, scale: 0.9, duration: 0.3, ease: 'power2.in' }, 35.5)
    // the Excel file drops out of the laptop
    .fromTo(
      excel,
      { x: () => at().x, y: () => at().y + 150, scale: 0.3, rotation: -10, autoAlpha: 0 },
      {
        x: () => excelAt(layout).x,
        y: () => excelAt(layout).y,
        scale: 1,
        rotation: -4,
        autoAlpha: 1,
        duration: 0.55,
        ease: 'power3.out',
        immediateRender: false,
      },
      36.1,
    )
    .to(els.cursor, { autoAlpha: 0, duration: 0.25 }, 36.4)
    .to({}, { duration: 1.0 }, 36.5)
  // On a phone the phone steps down out of the cards' way, and back.
  if (!layout.wide) {
    tl.to(phone, { y: () => layout.viewport.height * 0.36, duration: 0.7 }, 29.8).to(
      phone,
      { y: () => layout.f1.y, duration: 0.7 },
      35.6,
    )
  }
  clickAt(tl, acur, 33.2)
  // Export to Excel.
  cursorTo(tl, els, els.ca.exportButton, 35.65)
  clickAt(tl, els.cursor, 36.02)

  captionIn(tl, captions.herMark, 30.3)
  captionOut(tl, captions.herMark, 31.8)
  captionIn(tl, captions.addsUp, 32.0)
  captionOut(tl, captions.addsUp, 33.7)
  captionIn(tl, captions.slipping, 34.2)
  captionOut(tl, captions.slipping, 35.5)
  captionIn(tl, captions.excel, 35.8)
}
