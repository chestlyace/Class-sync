import { gsap } from 'gsap'
import { cardAtLaptop } from '../layout'
import { captionIn, captionOut, clickAt, cursorTo } from './helpers'
import type { Chapter } from './types'

/**
 * Any time, the AI assistant (timeline 46.6 to the end, 55.6). The lecturer asks their own
 * assistant who is slipping; it reads what the lecturer can see, drafts a catch-up test and
 * says nothing has gone to students. The draft waits on the laptop, where only the lecturer
 * starts it. Times are the prototype's; the timeline ends here, after a last rest (54.6 to 55.6).
 */
export const assistant: Chapter = (tl, els, layout) => {
  const { phone, laptop, captions } = els
  const { chat, chatIn } = els.assistant
  // Where the chat stands in front of the laptop, at reading size (prototype `chatAt`).
  const at = () => cardAtLaptop(layout, laptop.offsetWidth, chatIn.offsetHeight)

  gsap.set(chat, { xPercent: -50, transformOrigin: '50% 0%' })

  captionOut(tl, captions.nextClass, 46.6)
  tl.to(els.railFill, { scaleX: 1, duration: 8.4, ease: 'none' }, 46.7)
    .to(laptop, { scale: 0.97, duration: 0.5 }, 46.8)
    .fromTo(
      chat,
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
      46.8,
    )
    // the draft goes into the laptop, where only the lecturer can start it
    .to(chat, { scale: () => at().s * 0.45, y: () => at().y + 70, autoAlpha: 0, duration: 0.5, ease: 'power2.in' }, 52.4)
    .to(laptop, { scale: 1, duration: 0.5 }, 52.8)
    .to(els.cursor, { autoAlpha: 0, duration: 0.25 }, 53.8)
    // the end of the class: a last rest, so the page can be scrolled to its end
    .to({}, { duration: 1.0 }, 54.6)
  // On a phone the phone steps down out of the chat's way, and back.
  if (!layout.wide) {
    tl.to(phone, { y: () => layout.viewport.height * 0.42, duration: 0.7 }, 46.9).to(
      phone,
      { y: () => layout.f1.y, duration: 0.6 },
      52.5,
    )
  }
  // Start catch-up.
  cursorTo(tl, els, els.assistant.catchUpButton, 53.0)
  clickAt(tl, els.cursor, 53.4)

  captionIn(tl, captions.ask, 47.2)
  captionOut(tl, captions.ask, 48.9)
  captionIn(tl, captions.reads, 49.1)
  captionOut(tl, captions.reads, 51.4)
  captionIn(tl, captions.drafts, 51.6)
  captionOut(tl, captions.drafts, 54.2)
  captionIn(tl, captions.nothingSent, 54.4)
}
