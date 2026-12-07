'use client'

import { CheckCheck } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { markAllReadAction } from './actions'

/** Marks every inbox item read; the page and the nav's count refresh. */
export function MarkAllReadButton() {
  const t = useTranslations('notifications')
  const [pending, start] = useTransition()
  return (
    <Button type="button" variant="outline" pending={pending} onClick={() =>
        start(async () => {
          try {
            await markAllReadAction()
          } catch {
            // A failed request leaves everything as it was.
          }
        })
      }>
      <CheckCheck aria-hidden="true" data-icon="inline-start" />
      {t('markAllRead')}
    </Button>
  )
}
