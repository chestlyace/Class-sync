'use client'

import type { LucideIcon } from 'lucide-react'
import Link from 'next/link'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'

/** A menu row: an icon tile, a title, and an optional hint under it. A link, or a button with `onSelect`. */
export function MenuItem({
  icon: Icon,
  title,
  hint,
  href,
  onSelect,
}: {
  icon: LucideIcon
  title: string
  hint?: string
  href?: string
  onSelect?: () => void
}) {
  const body = (
    <>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground">
        <Icon aria-hidden="true" className="size-4" />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="text-[14.5px]">{title}</span>
        {hint && <span className="text-[12.5px] text-muted-foreground">{hint}</span>}
      </span>
    </>
  )
  const className = 'gap-3 rounded-xl px-2.5 py-2'
  return href ? (
    <DropdownMenuItem asChild className={className}>
      <Link href={href}>{body}</Link>
    </DropdownMenuItem>
  ) : (
    <DropdownMenuItem className={className} onSelect={onSelect}>
      {body}
    </DropdownMenuItem>
  )
}
