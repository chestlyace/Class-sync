import { MousePointer2 } from 'lucide-react'
import Image from 'next/image'
import { useEffect, useRef, type ReactNode } from 'react'
import { LAPTOP_PHOTO_HEIGHT, LAPTOP_PHOTO_WIDTH, LAPTOP_SCREEN } from './laptop-geometry'

/**
 * The lecturer's laptop, from the test on: a photo with a live screen mapped onto the photo's
 * screen in perspective (LAPTOP_SCREEN.matrix3d). The laptop is drawn at the photo's own size
 * and scaled to its box (`--k`), so the screen stays on the photo's screen at every size. The
 * screen's views are `children`; the lecturer's cursor, the dark screen before it wakes and the
 * glass sheen sit above them. Not shown in the still layout.
 *
 * `photo` says how to load the photo: `null` on pages whose window never reaches the laptop (the
 * home page: not loaded at all), `eager` when the laptop is on stage from the window's start,
 * `lazy` when it comes in later.
 */
export function Laptop({ photo, children }: { photo: 'eager' | 'lazy' | null; children: ReactNode }) {
  const mockRef = useRef<HTMLDivElement>(null)
  const innerRef = useRef<HTMLDivElement>(null)

  // The drawn laptop follows its box: --k is the box's width over the photo's (prototype fitMock).
  useEffect(() => {
    const mock = mockRef.current
    const inner = innerRef.current
    if (!mock || !inner) return
    const fit = () => inner.style.setProperty('--k', String(mock.offsetWidth / LAPTOP_PHOTO_WIDTH))
    fit()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(fit)
    observer.observe(mock)
    return () => observer.disconnect()
  }, [])

  return (
    // data-phase: lobby, running or ended (applyState); the markup is the still time's.
    <div className="laptop" data-cs="laptop" data-phase="lobby" aria-hidden="true">
      <div className="mock" ref={mockRef}>
        <div className="mock-in" ref={innerRef}>
          {photo && (
            <Image
              src="/site/laptop.webp"
              width={LAPTOP_PHOTO_WIDTH}
              height={LAPTOP_PHOTO_HEIGHT}
              alt=""
              loading={photo}
              draggable={false}
            />
          )}
          <div
            className="lscreen"
            data-cs="laptop-screen"
            data-screen="live"
            style={{ transform: LAPTOP_SCREEN.matrix3d }}
          >
            {children}
            <MousePointer2 className="cursor" data-cs="cursor" strokeWidth={1.6} />
            <div className="ldark" data-cs="laptop-dark" />
            <div className="lsheen" />
          </div>
        </div>
      </div>
    </div>
  )
}
