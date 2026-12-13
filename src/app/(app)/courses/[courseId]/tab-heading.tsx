import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { cn } from '@/lib/utils'

/** A course tab's own heading, under the course frame, with the tab's actions beside it. */
export function TabHeading({ title, actions }: { title: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <h2 className="text-2xl font-semibold">{title}</h2>
      {actions && <div className="flex flex-wrap gap-2.5">{actions}</div>}
    </div>
  )
}

/** The Marks tab's two views: continuous assessment and participation. */
export async function MarksViews({ courseId, current }: { courseId: string; current: 'ca' | 'participation' }) {
  const t = await getTranslations('performance.lecturer')
  const base = `/courses/${encodeURIComponent(courseId)}/performance`
  const views = [
    { key: 'ca', href: base, label: t('title'), tour: undefined },
    { key: 'participation', href: `${base}/participation`, label: t('participationLink'), tour: 'ca-participation' },
  ] as const
  return (
    <nav aria-label={t('views')} className="flex rounded-full border p-1">
      {views.map((view) => (
        <Link
          key={view.key}
          href={view.href}
          data-tour={view.tour}
          aria-current={view.key === current ? 'page' : undefined}
          className={cn(
            'rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
            view.key === current ? 'bg-accent text-foreground' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {view.label}
        </Link>
      ))}
    </nav>
  )
}
