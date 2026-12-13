import { getTranslations } from 'next-intl/server'
import { cn } from '@/lib/utils'

/**
 * While Today loads: its shape in quiet grey (a header, the main column's card and rows, the
 * course rows beside it), so nothing jumps when the real page arrives.
 */
export default async function DashboardLoading() {
  const t = await getTranslations('common')
  const bar = 'block rounded-full bg-muted motion-safe:animate-pulse'
  const rows = (n: number) => (
    <div className="flex flex-col divide-y rounded-[20px] border">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="flex min-h-16 flex-col justify-center gap-2 px-4.5 py-3.5">
          <span className={cn(bar, 'h-4 w-44 max-w-full')} />
          <span className={cn(bar, 'h-3 w-28')} />
        </div>
      ))}
    </div>
  )
  return (
    <div role="status" className="flex animate-skeleton-in flex-col gap-10 motion-reduce:[animation-duration:0s]">
      <span className="sr-only">{t('loading')}</span>
      <div aria-hidden="true" className="flex flex-col gap-3">
        <span className={cn(bar, 'h-3 w-36')} />
        <span className={cn(bar, 'h-11 w-64 max-w-full rounded-xl sm:h-14 sm:w-80')} />
      </div>
      <div aria-hidden="true" className="grid items-start gap-9 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex flex-col gap-8">
          <div className="flex min-h-48 flex-col gap-3 rounded-[28px] border px-5 py-6 sm:px-7">
            <span className={cn(bar, 'h-3 w-24')} />
            <span className={cn(bar, 'h-7 w-56 max-w-full rounded-lg')} />
            <span className={cn(bar, 'mt-auto h-12 w-44 rounded-xl')} />
          </div>
          {rows(2)}
        </div>
        {rows(3)}
      </div>
    </div>
  )
}
