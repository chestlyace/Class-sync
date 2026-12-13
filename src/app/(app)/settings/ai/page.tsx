import { getLocale, getTranslations } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { ErrorState } from '@/components/error-state'
import { DEFAULT_LOCALE, isLocale } from '@/i18n/locale'
import { mcpResourceUrl, resolveAppOrigin } from '@/server/auth/auth'
import {
  listAccessTokens,
  listConnectedApps,
  MAX_ACCESS_TOKENS,
  TOKEN_NAME_MAX,
  type AccessTokenSummary,
  type ConnectedApp,
} from '@/server/mcp/connections'
import { getSessionUser } from '@/server/auth/session'
import { loadPage } from '../../load-page'
import { AiAssistantsSection, type AppRow, type TokenRow } from '../ai-assistants'
import { dayFormatter } from '../format'

export async function generateMetadata() {
  const t = await getTranslations('settings.ai')
  return { title: t('title') }
}

function hostOf(uri: string | null): string | null {
  if (!uri) return null
  try {
    return new URL(uri).host
  } catch {
    return null
  }
}

function toTokenRows(tokens: AccessTokenSummary[], day: (d: Date) => string): TokenRow[] {
  const now = Date.now()
  return tokens.map((tk) => ({
    id: tk.id,
    name: tk.name,
    start: tk.start,
    created: day(tk.createdAt),
    lastUsed: tk.lastUsedAt ? day(tk.lastUsedAt) : null,
    expires: tk.expiresAt ? day(tk.expiresAt) : null,
    expired: tk.expiresAt !== null && tk.expiresAt.getTime() <= now,
  }))
}

function toAppRows(apps: ConnectedApp[], day: (d: Date) => string): AppRow[] {
  return apps.map((app) => ({
    clientId: app.clientId,
    name: app.name,
    host: hostOf(app.uri),
    canRead: app.scopes.includes('clasync:read'),
    canDraft: app.scopes.includes('clasync:write'),
    connected: day(app.connectedAt),
  }))
}

/** Lecturers only: students never see AI assistants. */
export default async function AiAssistantsPage() {
  const user = await getSessionUser()
  if (user?.role !== 'lecturer') notFound()
  const rawLocale = await getLocale()
  const day = dayFormatter(isLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE)
  const data = await loadPage(async (ctx) => {
    const [tokens, apps] = await Promise.all([listAccessTokens(ctx), listConnectedApps(ctx)])
    return { tokens, apps }
  })
  if (!data.ok) return <ErrorState code={data.code} />
  return (
    <AiAssistantsSection
      connectorUrl={mcpResourceUrl(resolveAppOrigin())}
      tokens={toTokenRows(data.data.tokens, day)}
      apps={toAppRows(data.data.apps, day)}
      maxTokens={MAX_ACCESS_TOKENS}
      nameMax={TOKEN_NAME_MAX}
    />
  )
}
