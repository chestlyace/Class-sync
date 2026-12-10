import type { Breadcrumb, Event } from '@sentry/nextjs'

const ANSI_COLOUR =new RegExp(`${String.fromCharCode(27)}\\[\\d+m`, 'g')

/**
 * True for Next.js's own log of a failed request: console.error('⨯', error), written just before
 * its onRequestError hook runs. Sentry reports an error object only once, so capturing this log
 * would swallow the hook's fuller report (route, request); the server skips it instead.
 */
export function isNextRequestErrorLog(args: unknown[]): boolean {
  const [first, second] = args
  return typeof first === 'string' && first.replace(ANSI_COLOUR, '') === '⨯' && second instanceof Error
}

// Node codes are usually numeric (DEP0040), but libraries emit their own, e.g. the AI SDK's
// AISDK_DEP_IMAGE_CONTENT_PART. Allow letters, digits, underscores and dashes in the code.
const NODE_WARNING = /^\(node:\d+\) (?:\[[A-Z][A-Z0-9_-]*\] )?\w*Warning: /

/**
 * True for a runtime warning Node prints by itself, such as "(node:8) ExperimentalWarning: …" at
 * every cold start on Vercel. It goes through console.error but isn't a failure in the app, so the
 * server leaves it out of Sentry (it filled CLASYNC-5 with thousands of events). Library codes
 * without a digit were missed, which brought it back as CLASYNC-13.
 */
export function isNodeWarningLog(args: unknown[]): boolean {
  return args.length === 1 && typeof args[0] === 'string' && NODE_WARNING.test(args[0])
}

/**
 * True for Node's error when a client hangs up before its request body has arrived ("aborted",
 * ECONNRESET, from the HTTP server's abortIncoming). Phones on weak connections do this all the
 * time and retry; nothing failed on the server. Was filling CLASYNC-14 from the /monitoring tunnel.
 */
export function isClientAbort(err: unknown): boolean {
  return err instanceof Error && err.message === 'aborted' && (err as { code?: unknown }).code === 'ECONNRESET'
}

/** True for a console.error call that logs a client hang-up (isClientAbort); left out of Sentry. */
export function isClientAbortLog(args: unknown[]): boolean {
  return args.some(isClientAbort)
}

const BETTER_AUTH_STATE_LOG = /^\S+ ERROR \[Better Auth\]: Failed to parse state$/
const NOT_PERSISTED = 'State mismatch: State not persisted correctly'

/**
 * True for Better Auth's log of a Google callback it refused because the sign-in state was gone: expired,
 * already used, or its cookie missing (opened twice, back button, finished in another browser). The
 * visitor comes back to the sign-in page, or the page that started it, with `error=state_mismatch`
 * and a message (auth.google.expired). Was filling CLASYNC-B and CLASYNC-C. A state that doesn't
 * match its cookie for any other reason is still reported.
 */
export function isExpiredOAuthStateLog(args: unknown[]): boolean {
  if (args.length !== 2 || typeof args[0] !== 'string') return false
  if (!BETTER_AUTH_STATE_LOG.test(args[0].replace(ANSI_COLOUR, ''))) return false
  const error = args[1]
  if (!(error instanceof Error)) return false
  const code = (error as { code?: unknown }).code
  return code === 'state_mismatch' || (code === 'state_security_mismatch' && error.message === NOT_PERSISTED)
}

// Better Auth's logger writes "<ISO time> ERROR [Better Auth]: <message>" (ANSI colours when the
// terminal has them). Only outcomes the app already handles for the user belong here.
const BETTER_AUTH_EXPECTED = /^\S+ ERROR \[Better Auth\]: (?:signup_disabled|account_not_linked)$/

/**
 * True for Better Auth's log of a Google sign-in it refused on purpose, which the sign-in and
 * sign-up pages explain to the visitor:
 * - `signup_disabled`: no Clasync account for that Google account (disableImplicitSignUp); was
 *   filling CLASYNC-13.
 * - `account_not_linked`: an account with that email exists but its address isn't confirmed, so
 *   Google isn't joined to it (requireLocalEmailVerified); was filling CLASYNC-17.
 * Other link failures (`unable_to_link_account`, …) are still reported.
 */
export function isExpectedAuthLog(args: unknown[]): boolean {
  return (
    args.length === 1 && typeof args[0] === 'string' && BETTER_AUTH_EXPECTED.test(args[0].replace(ANSI_COLOUR, ''))
  )
}

const CLOSED_CONNECTION = 'Connection closed.'
const NATIVE_FRAME = '[native code]'

/**
 * True for Safari's own "Connection closed." error, thrown when a React Server Components fetch
 * stream is cut by a route change. It has no app frame (the stack is just native code), and the
 * console shows React error #412 just before it. There is nothing in Clasync to fix, so the
 * client leaves it out of Sentry (CLASYNC-1F). Other browsers and app stack frames still report.
 */
export function isSafariConnectionClosed(event: Event): boolean {
  const errors = event.exception?.values
  if (!errors || errors.length !== 1) return false
  const [error] = errors
  if (error.type !== 'Error' || error.value !== CLOSED_CONNECTION) return false
  const frames = error.stacktrace?.frames
  if (!frames?.length || !frames.every((frame) => frame.filename === NATIVE_FRAME)) return false
  const browser = event.contexts?.browser as { name?: unknown } | undefined
  return browser?.name === 'Safari' || browser?.name === 'Mobile Safari'
}

/**
 * Even with personal data off, Sentry reads a visitor's IP from forwarding headers
 * (x-forwarded-for on Vercel). Keep only the user agent, which says which browser failed.
 */
export function withoutVisitorIp<T extends Event>(event: T): T {
  if (event.request?.headers) {
    const userAgent = event.request.headers['user-agent']
    event.request.headers = userAgent ? { 'user-agent': userAgent } : {}
  }
  if (event.user) delete event.user.ip_address
  return event
}

const RESET_TOKEN_PARAM = 'token'

/**
 * Drops the `token` query parameter from a URL, absolute or same-site relative. Sentry masks token
 * *values* by default but still keeps the key and its value as `[Filtered]`; a password-reset link
 * must not carry the live token anywhere, so remove the parameter entirely.
 */
function withoutTokenInUrl(value: unknown): unknown {
  if (typeof value !== 'string' || !value.includes(`${RESET_TOKEN_PARAM}=`)) return value
  const absolute = /^[a-z][a-z\d+.-]*:\/\//i.test(value)
  if (!absolute && !value.startsWith('/')) return value
  try {
    const url = new URL(value, 'http://clasync.invalid')
    if (!url.searchParams.has(RESET_TOKEN_PARAM)) return value
    url.searchParams.delete(RESET_TOKEN_PARAM)
    return absolute ? url.toString() : `${url.pathname}${url.search}${url.hash}`
  } catch {
    return value
  }
}

function scrubUrlAttributes(attributes: Record<string, unknown> | undefined): void {
  if (!attributes) return
  for (const [key, value] of Object.entries(attributes)) {
    const clean = withoutTokenInUrl(value)
    if (clean !== value) attributes[key] = clean
  }
}

/** Applied in `beforeSend` on both client and server. */
export function withoutResetToken<T extends Event>(event: T): T {
  if (event.request?.url) event.request.url = withoutTokenInUrl(event.request.url) as string
  for (const breadcrumb of event.breadcrumbs ?? []) withoutResetTokenInBreadcrumb(breadcrumb)
  for (const span of event.spans ?? []) scrubUrlAttributes(span.data as Record<string, unknown> | undefined)
  return event
}

/** Applied in `beforeBreadcrumb`, so navigation crumbs never hold the token either. */
export function withoutResetTokenInBreadcrumb<T extends Breadcrumb>(breadcrumb: T): T {
  if (breadcrumb.message) breadcrumb.message = withoutTokenInUrl(breadcrumb.message) as string
  scrubUrlAttributes(breadcrumb.data)
  return breadcrumb
}

/** Applied in `beforeSendSpan` (v11 ignores `beforeSendTransaction` with streamed traces). */
export function withoutResetTokenInSpan<T extends { attributes?: Record<string, unknown> }>(span: T): T {
  scrubUrlAttributes(span.attributes)
  return span
}
