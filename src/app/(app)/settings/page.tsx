import { ChevronRight, Plus, ShieldCheck } from 'lucide-react'
import { getLocale, getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { ErrorState } from '@/components/error-state'
import { PageHeader, Panel, SectionHeading } from '@/components/page-header'
import { buttonVariants } from '@/components/ui/button'
import { DEFAULT_LOCALE, isLocale, type Locale } from '@/i18n/locale'
import { googleErrorKey } from '@/lib/auth-errors'
import { initials } from '@/lib/person-name'
import { mcpResourceUrl, resolveAppOrigin } from '@/server/auth/auth'
import { isGoogleSignInEnabled } from '@/server/auth/google'
import { getPhoneNumberState } from '@/server/auth/phone-number'
import { whatsAppCodesOpen } from '@/server/auth/phone-verification'
import { getSessionUser } from '@/server/auth/session'
import { listSignInMethods } from '@/server/auth/sign-in-methods'
import { announcementsEnabled } from '@/server/broadcasts/unsubscribe'
import { isAdmin } from '@/server/core/admin'
import { isAccountVerified } from '@/server/core/guards'
import { listMyClasses, type ClassSummary } from '@/server/classes/service'
import { config } from '@/server/core/config'
import {
  listAccessTokens,
  listConnectedApps,
  MAX_ACCESS_TOKENS,
  TOKEN_NAME_MAX,
  type AccessTokenSummary,
  type ConnectedApp,
} from '@/server/mcp/connections'
import { getClassReminders } from '@/server/push/preferences'
import { listMyDevices } from '@/server/push/subscriptions'
import { getSchool, type School } from '@/server/schools/service'
import { getWhatsAppSettings } from '@/server/whatsapp/link'
import { listSeenGuides } from '@/server/guides/service'
import { loadPage } from '../load-page'
import { AiAssistantsSection, type AppRow, type TokenRow } from './ai-assistants'
import { AnnouncementsSwitch } from './announcements'
import { GuidesSettings } from './guides'
import { NotificationsSettings } from './notifications'
import { WhatsAppSettings } from './whatsapp'
import { WhatsAppNumberCard } from './whatsapp-number-card'
import {
  AddMatriculeForm,
  ChangePasswordForm,
  GoogleSignInMethod,
  LanguageSwitch,
  ThemeSwitch,
  NameForm,
  SchoolLocationButton,
} from './settings-forms'

export async function generateMetadata() {
  const t = await getTranslations('settings')
  return { title: t('title') }
}

type SchoolGroup = { school: School; classes: ClassSummary[] }

/** "9 Nov 2026" / "9 nov. 2026", in the app's time zone. */
function dayFormatter(locale: Locale): (date: Date) => string {
  const format = new Intl.DateTimeFormat(locale === 'fr' ? 'fr-FR' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: config.timeZone,
  })
  return (date) => format.format(date)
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

export default async function SettingsPage({ searchParams }: PageProps<'/settings'>) {
  // Connecting Google that failed comes back here with `error`.
  const googleError = googleErrorKey((await searchParams).error)
  const user = await getSessionUser()
  if (!user) return null
  const t = await getTranslations('settings')
  // Server-side only: the admin strings aren't sent to the browser outside the admin area.
  const tAdmin = await getTranslations('admin')
  const rawLocale = await getLocale()
  const locale = isLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE
  const isLecturer = user.role === 'lecturer'

  const data = await loadPage(async (ctx) => {
    const [classes, signIn, devices, announcements, whatsapp, seenGuides, phoneState] = await Promise.all([
      listMyClasses(ctx),
      listSignInMethods(ctx),
      listMyDevices(ctx),
      announcementsEnabled(ctx),
      getWhatsAppSettings(ctx),
      listSeenGuides(ctx),
      getPhoneNumberState(ctx),
    ])
    if (!isLecturer) {
      // Only students have the class reminder switch.
      const classReminders = await getClassReminders(ctx)
      return { classes, signIn, devices, announcements, whatsapp, seenGuides, phoneState, classReminders, schools: [] as SchoolGroup[], tokens: [], apps: [] }
    }
    const schoolIds = [...new Set(classes.map((c) => c.schoolId))]
    const [schools, tokens, apps] = await Promise.all([
      Promise.all(schoolIds.map((id) => getSchool(ctx, id))),
      listAccessTokens(ctx),
      listConnectedApps(ctx),
    ])
    return {
      classes,
      signIn,
      devices,
      announcements,
      whatsapp,
      seenGuides,
      phoneState,
      classReminders: null,
      schools: schools.map((school) => ({ school, classes: classes.filter((c) => c.schoolId === school.id) })),
      tokens,
      apps,
    }
  })
  if (!data.ok) return <ErrorState code={data.code} />
  const { classes, signIn, devices, announcements, whatsapp, seenGuides, phoneState, classReminders, schools, tokens, apps } = data.data
  // Add and Change need WhatsApp codes to be on; a number the account already has can always be seen and removed.
  const codesOpen = await whatsAppCodesOpen()
  const accountVerified = isAccountVerified(user)
  const day = dayFormatter(locale)

  return (
    <>
      <PageHeader eyebrow={isLecturer ? t('lecturer') : t('student')} title={t('title')} />

      <Panel className="flex flex-wrap items-center gap-5">
        <span
          aria-hidden="true"
          className="flex size-16 shrink-0 items-center justify-center rounded-full bg-foreground font-mono text-xl font-semibold text-background"
        >
          {initials(user.name)}
        </span>
        <div className="flex min-w-0 flex-[1_1_220px] flex-col gap-0.5">
          <span className="text-xl font-semibold break-words">{user.name}</span>
          <span className="break-all text-subtle">{user.email}</span>
          <span className="font-mono text-[11px] font-semibold tracking-[0.1em] text-muted-foreground uppercase">
            {isLecturer ? t('lecturer') : t('student')} · {accountVerified ? t('account.verified') : t('account.unverified')}
            {accountVerified && !user.emailVerified ? ` · ${t('account.emailUnverified')}` : ''}
          </span>
        </div>
        <NameForm initialName={user.name} />
      </Panel>

      {isAdmin(user) && (
        <Link
          href="/admin"
          className="group flex items-center gap-4 rounded-3xl border bg-card px-5 py-4 outline-none transition-colors hover:border-foreground/30 focus-visible:ring-3 focus-visible:ring-ring/50 sm:px-7"
        >
          <ShieldCheck aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="font-semibold">{tAdmin('settingsLink.title')}</span>
            <span className="text-sm text-muted-foreground">{tAdmin('settingsLink.description')}</span>
          </span>
          <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
        </Link>
      )}

      <section aria-labelledby="preferences" className="flex scroll-mt-24 flex-col gap-4">
        <SectionHeading id="preferences">{t('preferences.title')}</SectionHeading>
        <Panel className="flex flex-col gap-6">
          <LanguageSwitch locale={locale} />
          <ThemeSwitch />
        </Panel>
      </section>

      <section aria-labelledby="guides" className="flex scroll-mt-24 flex-col gap-4">
        <div className="flex flex-col gap-1">
          <SectionHeading id="guides">{t('guides.title')}</SectionHeading>
          <p className="text-sm text-muted-foreground">{t('guides.description')}</p>
        </div>
        <Panel>
          <GuidesSettings role={user.role} seen={seenGuides} />
        </Panel>
      </section>

      <section aria-labelledby="notifications" className="flex scroll-mt-24 flex-col gap-4">
        <div className="flex flex-col gap-1">
          <SectionHeading id="notifications">{t('notifications.title')}</SectionHeading>
          <p className="text-sm text-muted-foreground">{t('notifications.description')}</p>
        </div>
        <Panel>
          <NotificationsSettings
            devices={devices.map((d) => ({ id: d.id, label: d.label, added: day(d.createdAt) }))}
            classReminders={classReminders}
          />
          <div className="mt-6 border-t pt-6">
            <AnnouncementsSwitch initial={announcements} />
          </div>
        </Panel>
      </section>

      {(codesOpen || phoneState.phone) && (
        <section aria-labelledby="whatsapp-number" className="flex scroll-mt-24 flex-col gap-4">
          <div className="flex flex-col gap-1">
            <SectionHeading id="whatsapp-number">{t('whatsappNumber.title')}</SectionHeading>
            <p className="text-sm text-muted-foreground">{t('whatsappNumber.description')}</p>
          </div>
          <Panel>
            <WhatsAppNumberCard
              phone={phoneState.phone}
              verified={phoneState.verified}
              emailVerified={phoneState.emailVerified}
              canChange={codesOpen}
            />
          </Panel>
        </section>
      )}

      {whatsapp.available && (
        <section aria-labelledby="whatsapp" className="flex scroll-mt-24 flex-col gap-4">
          <div className="flex flex-col gap-1">
            <SectionHeading id="whatsapp">{t('whatsapp.title')}</SectionHeading>
            <p className="text-sm text-muted-foreground">{t('whatsapp.description')}</p>
          </div>
          <Panel>
            <WhatsAppSettings maskedPhone={whatsapp.maskedPhone} prefs={whatsapp.prefs} roles={whatsapp.roles} />
          </Panel>
        </section>
      )}

      {isLecturer ? (
        <section aria-labelledby="where-you-teach" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <SectionHeading id="where-you-teach">{t('schools.title')}</SectionHeading>
            </div>
            <Link href="/schools/new" className={buttonVariants({ variant: 'outline' })}>
              <Plus aria-hidden="true" data-icon="inline-start" />
              {t('schools.add')}
            </Link>
          </div>
          {schools.length === 0 ? (
            <Panel>
              <p className="text-muted-foreground">{t('schools.empty')}</p>
            </Panel>
          ) : (
            <ul className="flex flex-col gap-3">
              {schools.map(({ school, classes: schoolClasses }) => {
                const located = school.latitude !== null && school.longitude !== null
                return (
                  <li key={school.id}>
                    <Panel className="flex flex-col gap-3">
                      <h3 className="font-semibold">
                        {school.name} <span className="font-normal text-muted-foreground">· {school.town}</span>
                      </h3>
                      <ul className="flex flex-col gap-1">
                        {schoolClasses.map((cls) => (
                          <li key={cls.id}>
                            <Link
                              href={`/classes/${encodeURIComponent(cls.id)}`}
                              className="text-sm text-subtle hover:text-primary hover:underline"
                            >
                              {cls.name} · {cls.academicYear}
                            </Link>
                          </li>
                        ))}
                      </ul>
                      {located ? (
                        <p className="text-[13px] text-muted-foreground">{t('schools.located', { radius: school.radiusM })}</p>
                      ) : (
                        <div className="flex flex-col gap-2">
                          <p className="text-[13px] text-late">{t('schools.notLocated')}</p>
                          <SchoolLocationButton schoolId={school.id} />
                        </div>
                      )}
                    </Panel>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      ) : (
        <section aria-labelledby="my-classes" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <SectionHeading id="my-classes">{t('classes.title')}</SectionHeading>
            </div>
            <Link href="/join" className={buttonVariants({ variant: 'outline' })}>
              <Plus aria-hidden="true" data-icon="inline-start" />
              {t('classes.join')}
            </Link>
          </div>
          {classes.length === 0 ? (
            <Panel>
              <p className="text-muted-foreground">{t('classes.empty')}</p>
            </Panel>
          ) : (
            <ul className="flex flex-col gap-3">
              {classes.map((cls) => (
                <li key={cls.id}>
                  <Panel className="flex flex-col gap-0.5">
                    <span className="font-semibold">{cls.name}</span>
                    <span className="text-sm text-muted-foreground">
                      {cls.schoolName} · {cls.academicYear}
                    </span>
                    {cls.myMatricule ? (
                      <span className="font-mono text-xs tracking-[0.04em] text-subtle uppercase">
                        {t('classes.matricule', { matricule: cls.myMatricule })}
                      </span>
                    ) : (
                      <>
                        <span className="text-sm text-muted-foreground">{t('classes.noMatricule')}</span>
                        <AddMatriculeForm classId={cls.id} />
                      </>
                    )}
                  </Panel>
                </li>
              ))}
            </ul>
          )}
          <p className="text-[13px] text-muted-foreground">{t('classes.matriculeHint')}</p>
        </section>
      )}

      {isLecturer && (
        <AiAssistantsSection
          connectorUrl={mcpResourceUrl(resolveAppOrigin())}
          tokens={toTokenRows(tokens, day)}
          apps={toAppRows(apps, day)}
          maxTokens={MAX_ACCESS_TOKENS}
          nameMax={TOKEN_NAME_MAX}
        />
      )}

      {(isGoogleSignInEnabled() || signIn.googleAccountId) && (
        <section aria-labelledby="sign-in-methods" className="flex scroll-mt-24 flex-col gap-4">
          <div className="flex flex-col gap-1">
            <SectionHeading id="sign-in-methods">{t('signInMethods.title')}</SectionHeading>
            <p className="text-sm text-muted-foreground">{t('signInMethods.description')}</p>
          </div>
          <Panel>
            <GoogleSignInMethod
              googleAccountId={signIn.googleAccountId}
              hasPassword={signIn.password}
              emailVerified={phoneState.emailVerified}
              error={googleError}
            />
          </Panel>
        </section>
      )}

      {/* An account made with Google has no password to change. */}
      {signIn.password && (
        <section aria-labelledby="password" className="flex flex-col gap-4">
          <SectionHeading id="password">{t('password.title')}</SectionHeading>
          <Panel>
            <ChangePasswordForm />
          </Panel>
        </section>
      )}
    </>
  )
}
