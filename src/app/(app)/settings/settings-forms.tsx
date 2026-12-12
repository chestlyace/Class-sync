'use client'

import { LocateFixed } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { useActionState, useState, useSyncExternalStore, useTransition } from 'react'
import { useTheme } from 'next-themes'
import { setLocale } from '@/app/actions/locale'
import { ActionError, isInvalidField } from '@/components/action-error'
import { GoogleMark } from '@/components/google-button'
import { PasswordInput } from '@/components/password-input'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import type { ActionResult } from '@/lib/action-result'
import { authClient } from '@/lib/auth-client'
import { authErrorKey } from '@/lib/auth-errors'
import { APP_THEMES } from '@/lib/app-theme'
import { submitWith } from '@/lib/form-submit'
import type { Locale } from '@/i18n/locale'
import { addMatriculeAction, setSchoolLocationAction } from './actions'

/** Edit the display name in place. */
export function NameForm({ initialName }: { initialName: string }) {
  const t = useTranslations('settings.account')
  const tRoot = useTranslations()
  const router = useRouter()
  const [editing, setEditing] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = String(new FormData(event.currentTarget).get('name') ?? '').trim()
    if (!name) {
      setError(t('nameRequired'))
      return
    }
    setPending(true)
    setError(null)
    try {
      const { error: authError } = await authClient.updateUser({ name })
      if (authError) {
        setError(tRoot(authErrorKey(authError.code, authError.status)))
        return
      }
      setEditing(false)
      router.refresh()
    } catch {
      setError(tRoot('common.genericError'))
    } finally {
      setPending(false)
    }
  }

  if (!editing) {
    return (
      <Button type="button" variant="outline" onClick={() => setEditing(true)}>
        {t('editName')}
      </Button>
    )
  }
  return (
    <form onSubmit={onSubmit} noValidate className="flex w-full flex-col gap-3">
      <Field>
        <FieldLabel htmlFor="settings-name">{t('name')}</FieldLabel>
        <Input id="settings-name" name="name" defaultValue={initialName} autoComplete="name" maxLength={80} autoFocus />
        <FieldError>{error}</FieldError>
      </Field>
      <div className="flex gap-2">
        <Button type="submit" pending={pending}>
          {t('save')}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setEditing(false)}>
          {tRoot('common.cancel')}
        </Button>
      </div>
    </form>
  )
}

/** English / Français. Saved on the profile, so emails follow it too. */
export function LanguageSwitch({ locale }: { locale: Locale }) {
  const t = useTranslations('settings.preferences')
  const tCommon = useTranslations('common')
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  return (
    <FieldSet>
      <FieldLegend variant="label">{t('language')}</FieldLegend>
      <FieldDescription>{t('languageHint')}</FieldDescription>
      <div className="grid max-w-xs grid-cols-2 gap-1 rounded-full bg-accent p-1" aria-busy={pending || undefined}>
        {(['en', 'fr'] as const).map((value) => (
          <label
            key={value}
            className="flex h-10 cursor-pointer items-center justify-center rounded-full text-sm font-medium text-subtle has-[:checked]:bg-background has-[:checked]:font-semibold has-[:checked]:text-foreground has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50"
          >
            <input
              type="radio"
              name="locale"
              value={value}
              checked={locale === value}
              disabled={pending}
              onChange={() =>
                startTransition(async () => {
                  await setLocale(value)
                  router.refresh()
                })
              }
              className="sr-only"
            />
            {value === 'en' ? tCommon('english') : tCommon('french')}
          </label>
        ))}
      </div>
    </FieldSet>
  )
}

const noSubscribe = () => () => {}

/** Light, dark, or Auto (the device's setting). Kept in this browser, not on the profile. */
export function ThemeSwitch() {
  const t = useTranslations('settings.preferences')
  const { theme, setTheme } = useTheme()
  // The choice is only known in the browser: render no selection on the server.
  const mounted = useSyncExternalStore(noSubscribe, () => true, () => false)
  const labels = { light: t('themeLight'), dark: t('themeDark'), system: t('themeSystem') }
  return (
    <FieldSet>
      <FieldLegend variant="label">{t('theme')}</FieldLegend>
      <FieldDescription>{t('themeHint')}</FieldDescription>
      <div className="grid max-w-sm grid-cols-3 gap-1 rounded-full bg-accent p-1">
        {APP_THEMES.map((value) => (
          <label
            key={value}
            className="flex h-10 cursor-pointer items-center justify-center rounded-full text-sm font-medium text-subtle has-[:checked]:bg-background has-[:checked]:font-semibold has-[:checked]:text-foreground has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50"
          >
            <input
              type="radio"
              name="theme"
              value={value}
              checked={mounted && theme === value}
              onChange={() => setTheme(value)}
              className="sr-only"
            />
            {labels[value]}
          </label>
        ))}
      </div>
    </FieldSet>
  )
}

/** For a class the student joined without a matricule: add it once the school assigns one. */
export function AddMatriculeForm({ classId }: { classId: string }) {
  const t = useTranslations('settings.classes')
  const tCommon = useTranslations('common')
  const [editing, setEditing] = useState(false)
  const [state, dispatch, pending] = useActionState(addMatriculeAction, null)
  const invalid = isInvalidField(state, 'matricule') || undefined
  const inputId = `matricule-${classId}`

  if (!editing) {
    return (
      <Button type="button" variant="outline" size="sm" onClick={() => setEditing(true)} className="mt-2 self-start">
        {t('addMatricule')}
      </Button>
    )
  }
  return (
    <form onSubmit={submitWith(dispatch)} noValidate className="mt-3 flex w-full flex-col gap-3">
      <input type="hidden" name="classId" value={classId} />
      <Field data-invalid={invalid}>
        <FieldLabel htmlFor={inputId}>{t('matriculeLabel')}</FieldLabel>
        <Input
          id={inputId}
          name="matricule"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={30}
          autoFocus
          aria-describedby={`${inputId}-hint`}
          aria-invalid={invalid}
          className="max-w-72 font-mono uppercase"
        />
        <FieldDescription id={`${inputId}-hint`}>{t('addMatriculeHint')}</FieldDescription>
        <ActionError state={state} overrides={{ CONFLICT: t('matriculeTaken') }} />
      </Field>
      <div className="flex gap-2">
        <Button type="submit" pending={pending}>
          {pending ? t('savingMatricule') : t('saveMatricule')}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setEditing(false)}>
          {tCommon('cancel')}
        </Button>
      </div>
    </form>
  )
}

/** For a school with no campus location yet: set it from where the lecturer stands now. */
export function SchoolLocationButton({ schoolId }: { schoolId: string }) {
  const t = useTranslations('settings.schools')
  const [state, setState] = useState<ActionResult<null> | null>(null)
  const [geoError, setGeoError] = useState<'denied' | 'unavailable' | null>(null)
  const [pending, setPending] = useState(false)

  function locate() {
    if (!('geolocation' in navigator)) {
      setGeoError('unavailable')
      return
    }
    setPending(true)
    setGeoError(null)
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          setState(
            await setSchoolLocationAction(schoolId, {
              latitude: coords.latitude,
              longitude: coords.longitude,
              accuracy: coords.accuracy,
            }),
          )
        } finally {
          setPending(false)
        }
      },
      (error) => {
        setGeoError(error.code === error.PERMISSION_DENIED ? 'denied' : 'unavailable')
        setPending(false)
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    )
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <Button type="button" variant="outline" size="sm" onClick={locate} pending={pending}>
        <LocateFixed aria-hidden="true" data-icon="inline-start" />
        {pending ? t('locating') : t('useMyLocation')}
      </Button>
      <p className="text-[13px] text-muted-foreground">{t('locationHint')}</p>
      {geoError && (
        <p role="alert" className="text-sm text-destructive">
          {geoError === 'denied' ? t('locationDenied') : t('locationUnavailable')}
        </p>
      )}
      <ActionError state={state} />
    </div>
  )
}

/**
 * Google as a way to sign in: connect it to this account (any Google address), or disconnect it
 * while a password remains. `error`: the message key of a connection that came back failed.
 */
export function GoogleSignInMethod({
  googleAccountId,
  hasPassword,
  emailVerified,
  error = null,
}: {
  /** The Google account row's id; null when Google isn't connected. */
  googleAccountId: string | null
  hasPassword: boolean
  /** Google can be connected only once the account's email is confirmed (the server refuses otherwise). */
  emailVerified: boolean
  error?: string | null
}) {
  const connected = googleAccountId !== null
  const canConnect = !connected && emailVerified
  const t = useTranslations('settings.signInMethods')
  const tRoot = useTranslations()
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState<string | null>(() => (error ? tRoot(error) : null))

  async function connect() {
    setPending(true)
    setMessage(null)
    try {
      const { error: authError } = await authClient.linkSocial({
        provider: 'google',
        callbackURL: '/settings#sign-in-methods',
        // Better Auth appends `?error=…`, so no fragment here.
        errorCallbackURL: '/settings',
      })
      if (authError) {
        setMessage(tRoot(authErrorKey(authError.code, authError.status)))
        setPending(false)
      }
      // Otherwise the browser is on its way to Google: keep the button disabled.
    } catch {
      setMessage(tRoot('common.genericError'))
      setPending(false)
    }
  }

  async function disconnect() {
    if (!googleAccountId) return
    setPending(true)
    setMessage(null)
    try {
      const { error: authError } = await authClient.unlinkAccount({ accountId: googleAccountId })
      if (authError) {
        setMessage(tRoot(authErrorKey(authError.code, authError.status)))
        return
      }
      router.refresh()
    } catch {
      setMessage(tRoot('common.genericError'))
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <GoogleMark className="size-5 shrink-0" />
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="font-semibold">{t('google')}</span>
          <span className="text-sm text-muted-foreground">{connected ? t('connected') : t('notConnected')}</span>
        </div>
        {canConnect && (
          <Button type="button" variant="outline" onClick={connect} pending={pending}>
            {pending ? t('connecting') : t('connect')}
          </Button>
        )}
        {connected && hasPassword && (
          <Button type="button" variant="ghost" onClick={disconnect} pending={pending}>
            {pending ? t('disconnecting') : t('disconnect')}
          </Button>
        )}
      </div>
      {canConnect && <p className="text-[13px] text-muted-foreground">{t('connectHint')}</p>}
      {!connected && !emailVerified && <p className="text-[13px] text-muted-foreground">{t('confirmEmailFirst')}</p>}
      {connected && !hasPassword && <p className="text-[13px] text-muted-foreground">{t('onlyMethod')}</p>}
      {message && (
        <p role="alert" className="text-sm text-destructive">
          {message}
        </p>
      )}
    </div>
  )
}

/** Change password: the current one, then the new one. Other devices are signed out. */
export function ChangePasswordForm() {
  const t = useTranslations('settings.password')
  const tRoot = useTranslations()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    setPending(true)
    setError(null)
    setDone(false)
    try {
      const { error: authError } = await authClient.changePassword({
        currentPassword: String(data.get('currentPassword') ?? ''),
        newPassword: String(data.get('newPassword') ?? ''),
        revokeOtherSessions: true,
      })
      if (authError) {
        setError(tRoot(authErrorKey(authError.code, authError.status)))
        return
      }
      form.reset()
      setDone(true)
    } catch {
      setError(tRoot('common.genericError'))
    } finally {
      setPending(false)
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="current-password">{t('current')}</FieldLabel>
          <PasswordInput id="current-password" name="currentPassword" autoComplete="current-password" required />
        </Field>
        <Field>
          <FieldLabel htmlFor="new-password">{t('new')}</FieldLabel>
          <PasswordInput id="new-password" name="newPassword" autoComplete="new-password" minLength={8} required />
          <FieldDescription>{t('hint')}</FieldDescription>
        </Field>
        <FieldError>{error}</FieldError>
        {done && (
          <p role="status" className="text-sm text-ok">
            {t('changed')}
          </p>
        )}
      </FieldGroup>
      <Button type="submit" pending={pending} className="self-start">
        {pending ? t('saving') : t('submit')}
      </Button>
    </form>
  )
}
