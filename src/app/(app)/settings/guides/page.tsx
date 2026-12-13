import { getTranslations } from 'next-intl/server'
import { ErrorState } from '@/components/error-state'
import { Panel } from '@/components/page-header'
import { listSeenGuides } from '@/server/guides/service'
import { loadPage } from '../../load-page'
import { AccountSection } from '../account-section'
import { GuidesSettings } from '../guides'

export async function generateMetadata() {
  const t = await getTranslations('settings.guides')
  return { title: t('title') }
}

export default async function GuidesPage() {
  const t = await getTranslations('settings.guides')
  const data = await loadPage(async (ctx) => ({ role: ctx.user.role, seen: await listSeenGuides(ctx) }))
  if (!data.ok) return <ErrorState code={data.code} />
  return (
    <AccountSection id="guides" title={t('title')} description={t('description')}>
      <Panel>
        <GuidesSettings role={data.data.role} seen={data.data.seen} />
      </Panel>
    </AccountSection>
  )
}
