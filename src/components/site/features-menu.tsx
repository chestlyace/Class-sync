'use client'

import { ChevronDown, Menu, X } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

export type FeaturesMenuItem = { href: string; tag: string; name: string; hint: string }

type FeaturesMenuProps = {
  /** The feature pages, then For schools: time (or tag), name and one line each. */
  items: FeaturesMenuItem[]
  labels: { features: string; open: string; close: string }
  /** Shown at the foot of the panel on phones only: the EN/FR switch and the sign-in links. */
  phoneExtras: ReactNode
}

const FEATURES_MENU_ID = 'site-menu'

/**
 * The nav's Features menu. From 900 px it is the "Features" button with a two-column panel under
 * it; on a phone the same button is the menu icon, and the panel also holds what the pill has no
 * room for. The panel stays inside the nav (no portal), so it keeps the public site's colours.
 */
export function FeaturesMenu({ items, labels, phoneExtras }: FeaturesMenuProps) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      buttonRef.current?.focus()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div ref={rootRef} className="min-[900px]:relative">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={FEATURES_MENU_ID}
        onClick={() => setOpen((value) => !value)}
        className="flex cursor-pointer items-center gap-1.5 rounded-full text-sm font-medium max-[900px]:size-9 max-[900px]:justify-center max-[900px]:bg-muted min-[900px]:py-1.5"
      >
        <span className="max-[900px]:hidden">{labels.features}</span>
        <ChevronDown
          aria-hidden="true"
          strokeWidth={2.4}
          className={cn(
            'size-3.5 transition-transform duration-200 ease-site motion-reduce:transition-none max-[900px]:hidden',
            open && 'rotate-180',
          )}
        />
        <span className="min-[900px]:hidden">
          {open ? <X aria-hidden="true" className="size-[18px]" /> : <Menu aria-hidden="true" className="size-[18px]" />}
          <span className="sr-only">{open ? labels.close : labels.open}</span>
        </span>
      </button>
      <div
        id={FEATURES_MENU_ID}
        data-open={open}
        // Following any link in the panel closes it (the new page keeps this layout mounted).
        onClick={(event) => {
          if ((event.target as Element).closest('a')) setOpen(false)
        }}
        className={cn(
          'absolute z-10 grid gap-1 rounded-[22px] border bg-background p-2.5 text-foreground shadow-[0_26px_60px_-22px_var(--site-shadow)]',
          'invisible -translate-y-2 opacity-0 transition-[opacity,translate,visibility] duration-200 ease-site motion-reduce:translate-y-0 motion-reduce:transition-[opacity,visibility]',
          'data-[open=true]:visible data-[open=true]:translate-y-0 data-[open=true]:opacity-100',
          // Phone: full width under the pill, scrolling inside itself if the screen is short.
          'right-0 left-0 top-[calc(100%+10px)] max-h-[calc(100dvh-96px)] grid-cols-1 overflow-y-auto overscroll-contain',
          // From 900 px: a two-column panel hanging under the button.
          'min-[900px]:right-auto min-[900px]:top-[calc(100%+20px)] min-[900px]:left-[-22px] min-[900px]:max-h-none min-[900px]:w-[min(580px,88vw)] min-[900px]:grid-cols-2 min-[900px]:overflow-visible',
        )}
      >
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="grid gap-0.5 rounded-[14px] px-3.5 py-3 transition-colors duration-150 hover:bg-muted"
          >
            <span className="font-mono text-[11px] font-semibold text-muted-foreground">{item.tag}</span>
            <span className="text-[15px] font-bold">{item.name}</span>
            <span className="text-[13px] leading-[1.35] text-muted-foreground">{item.hint}</span>
          </Link>
        ))}
        <div className="mt-1 flex flex-wrap items-center justify-between gap-2 border-t px-1.5 pt-3 pb-1 min-[900px]:hidden">
          {phoneExtras}
        </div>
      </div>
    </div>
  )
}
