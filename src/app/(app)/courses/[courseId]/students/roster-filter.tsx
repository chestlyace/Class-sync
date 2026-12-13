'use client'

import { Search } from 'lucide-react'
import { useId, useState } from 'react'
import { Input } from '@/components/ui/input'

export type FilterRow = { key: string; search: string; node: React.ReactNode }

/** The roster with a box that filters it by name, email or matricule as you type. */
export function RosterFilter({
  rows,
  label,
  placeholder,
  empty,
}: {
  rows: FilterRow[]
  label: string
  placeholder: string
  empty: string
}) {
  const id = useId()
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const shown = q ? rows.filter((r) => r.search.toLowerCase().includes(q)) : rows
  return (
    <div className="flex flex-col gap-3">
      <div className="relative max-w-sm">
        <label htmlFor={id} className="sr-only">
          {label}
        </label>
        <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id={id}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholder}
          className="pl-9"
        />
      </div>
      {shown.length === 0 ? (
        <p className="text-muted-foreground">{empty}</p>
      ) : (
        <ul className="flex flex-col divide-y rounded-3xl border">
          {shown.map((r) => (
            <li key={r.key}>{r.node}</li>
          ))}
        </ul>
      )}
    </div>
  )
}
