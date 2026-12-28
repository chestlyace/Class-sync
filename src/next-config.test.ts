import { getPathMatch } from 'next/dist/shared/lib/router/utils/path-match'
import { afterEach, describe, expect, it, vi } from 'vitest'

async function loadRedirects() {
  vi.resetModules()
  const { default: cfg } = await import('../next.config')
  return cfg.redirects!()
}

describe('next.config redirects', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('never sends staging to the production host', async () => {
    vi.stubEnv('VERCEL_ENV', 'preview')
    vi.stubEnv('BETTER_AUTH_URL', 'https://staging.clasync.online')
    expect(await loadRedirects()).toEqual([])
  })

  it('sends other production hosts to the canonical one', async () => {
    vi.stubEnv('VERCEL_ENV', 'production')
    vi.stubEnv('BETTER_AUTH_URL', 'https://clasync.online')
    const rules = await loadRedirects()
    expect(rules).toHaveLength(2)
    expect(rules.every((r) => r.destination.startsWith('https://clasync.online/'))).toBe(true)
    expect(rules[1]!.missing).toEqual([{ type: 'host', value: 'clasync.online' }])
  })

  it('does the same on Heroku (APP_ENV), and only http to https while the canonical host is still a platform name', async () => {
    vi.stubEnv('APP_ENV', 'production')
    vi.stubEnv('BETTER_AUTH_URL', 'https://clasync.online')
    expect(await loadRedirects()).toHaveLength(2)
    vi.stubEnv('BETTER_AUTH_URL', 'https://clasync-0a1b2c3d4e5f.herokuapp.com')
    const rules = await loadRedirects()
    expect(rules).toHaveLength(1)
    expect(rules[0]!.has).toContainEqual({ type: 'header', key: 'x-forwarded-proto', value: 'http' })
    vi.stubEnv('APP_ENV', 'staging')
    vi.stubEnv('BETTER_AUTH_URL', 'https://staging.clasync.online')
    expect(await loadRedirects()).toEqual([])
  })

  it('leaves cron calls and queue deliveries alone, and redirects everything else', async () => {
    vi.stubEnv('VERCEL_ENV', 'production')
    vi.stubEnv('BETTER_AUTH_URL', 'https://clasync.online')
    const [, rule] = await loadRedirects()
    // The same matcher Next.js uses for a redirect's `source`.
    const matches = getPathMatch(rule!.source)
    expect(matches('/api/queues/class-notices')).toBe(false)
    expect(matches('/api/cron/daily')).toBe(false)
    expect(matches('/dashboard')).not.toBe(false)
    expect(matches('/api/mcp')).not.toBe(false)
    expect(matches('/')).not.toBe(false)
  })

  it('sends http to https on the canonical host, for every path (CLASYNC-27)', async () => {
    vi.stubEnv('APP_ENV', 'production')
    vi.stubEnv('BETTER_AUTH_URL', 'https://clasync.online')
    const [rule] = await loadRedirects()
    expect(rule).toMatchObject({
      has: [
        { type: 'host', value: 'clasync.online' },
        { type: 'header', key: 'x-forwarded-proto', value: 'http' },
      ],
      destination: 'https://clasync.online/:path*',
      permanent: true,
    })
    const matches = getPathMatch(rule!.source)
    for (const path of ['/', '/sign-up', '/api/auth/sign-up/email', '/api/cron/reminders']) expect(matches(path)).not.toBe(false)
  })
})

describe('next.config headers', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('sends Strict-Transport-Security on every path in production only', async () => {
    const hsts = async () => {
      vi.resetModules()
      const { default: cfg } = await import('../next.config')
      return (await cfg.headers!()).filter((h) => h.headers.some((x) => x.key === 'Strict-Transport-Security')).map((h) => h.source)
    }
    vi.stubEnv('APP_ENV', 'production')
    expect(await hsts()).toEqual(['/:path*'])
    vi.stubEnv('APP_ENV', 'staging')
    expect(await hsts()).toEqual([])
  })
})
