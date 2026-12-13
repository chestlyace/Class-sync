import { ChevronRight, type LucideIcon } from 'lucide-react'
import Link from 'next/link'

/** The one list pattern: bordered rows, each a link. */
export function Rows({ children }: { children: React.ReactNode }) {
  return <ul className="divide-y overflow-hidden rounded-[20px] border bg-background empty:hidden">{children}</ul>
}

/** A whole-row link. `side` replaces the chevron; it must hold nothing clickable. */
export function RowLink({
  href,
  title,
  meta,
  icon: Icon,
  side,
  tour,
}: {
  href: string
  title: React.ReactNode
  meta?: React.ReactNode
  icon?: LucideIcon
  side?: React.ReactNode
  tour?: string
}) {
  return (
    <li>
      <Link
        href={href}
        data-tour={tour}
        className="group flex min-h-16 items-center gap-4 px-4.5 py-3.5 transition-colors outline-none hover:bg-muted focus-visible:bg-muted"
      >
        {Icon && (
          <span className="flex size-9.5 shrink-0 items-center justify-center rounded-xl bg-muted">
            <Icon aria-hidden="true" className="size-4" />
          </span>
        )}
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="font-semibold break-words">{title}</span>
          {meta && <span className="text-[13.5px] break-words text-muted-foreground">{meta}</span>}
        </span>
        {side ?? (
          <ChevronRight
            aria-hidden="true"
            className="size-4 shrink-0 text-muted-foreground transition-[color,transform] duration-200 group-hover:translate-x-0.5 group-hover:text-foreground motion-reduce:transition-none"
          />
        )}
      </Link>
    </li>
  )
}

/** A big "attended / total" figure for a row's side. */
export function RowFigure({ value, total, caption }: { value: number | string; total: number; caption: string }) {
  return (
    <span className="flex shrink-0 flex-col items-end">
      <span className="font-display text-[26px] leading-none tabular-nums">
        {value}
        <span className="text-muted-foreground">/{total}</span>
      </span>
      <span className="text-xs text-muted-foreground">{caption}</span>
    </span>
  )
}
