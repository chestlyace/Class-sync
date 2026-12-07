import { MEET_SCOPES } from '@/lib/google-meet-scopes'
import { parseMeetingUrl } from './meeting-url'

export { MEET_SCOPES }

/** Minimal client for the Google Meet REST API (spaces.create), called with a lecturer's own access token. */
const SPACES_URL = 'https://meet.googleapis.com/v2/spaces'
const TIMEOUT_MS = 10_000

export type MeetSpace = {
  spaceName: string
  meetingUrl: string
  meetingCode: string
  /** True when the space was created RESTRICTED, so students must knock and the host admits them. */
  knockingConfirmed: boolean
}

/**
 * Google refused the lecturer's token itself: 401, or 403 because the token lacks the Meet scopes. Only these mean
 * "connect Google again". Any other refusal is thrown as a plain Error: asking for permission again can't fix it.
 */
export class MeetPermissionError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'MeetPermissionError'
  }
}

type GoogleError = { status: string | null; reasons: string[]; message: string | null }

async function readError(res: Response): Promise<GoogleError> {
  try {
    const body: unknown = await res.json()
    const error = (body as { error?: { status?: unknown; details?: unknown; message?: unknown } } | null)?.error
    const details = Array.isArray(error?.details) ? error.details : []
    const reasons = details
      .map((d) => (d as { reason?: unknown } | null)?.reason)
      .filter((r): r is string => typeof r === 'string')
    return {
      status: typeof error?.status === 'string' ? error.status : null,
      reasons,
      message: typeof error?.message === 'string' ? error.message.slice(0, 300) : null,
    }
  } catch {
    return { status: null, reasons: [], message: null }
  }
}

async function post(accessToken: string, body: object, fetchImpl: typeof fetch): Promise<Response> {
  return fetchImpl(SPACES_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
}

/**
 * Logs Google's own reason, never the token. A refusal that ends in a failure is a `console.error`, so it reaches
 * Sentry with enough to act on. A RESTRICTED refusal that we retry without the setting is expected (personal Google
 * accounts can't change a meeting's access type: "updateAccessType is not available to the user", CLASYNC-19), so it
 * is only a `console.warn`, which stays out of Sentry. If the retry fails too, that refusal is logged as an error.
 */
function logRefusal(step: 'restricted' | 'plain', res: Response, err: GoogleError, retrying = false): void {
  const log = retrying ? console.warn : console.error
  log('[meet] Google Meet refused spaces.create', {
    step,
    httpStatus: res.status,
    status: err.status,
    reasons: err.reasons,
    message: err.message,
  })
}

const isServiceDisabled = (err: GoogleError) => err.reasons.includes('SERVICE_DISABLED')
const isScopeProblem = (err: GoogleError) => err.reasons.some((r) => /SCOPE/i.test(r))

function isPermissionFailure(res: Response, err: GoogleError): boolean {
  if (res.status === 401) return true
  return res.status === 403 && isScopeProblem(err)
}

/**
 * The first request (with RESTRICTED access) may be refused because of that setting alone: a 400, or a 403 that
 * is neither "API not enabled" nor a token-scope problem. Then it is worth one try without the setting.
 */
function worthRetryingWithoutConfig(res: Response, err: GoogleError): boolean {
  if (res.status === 400) return err.status === 'INVALID_ARGUMENT' || err.status === 'FAILED_PRECONDITION'
  return res.status === 403 && !isServiceDisabled(err) && !isScopeProblem(err)
}

/**
 * Creates a Meet space. Asks for RESTRICTED access (students knock, the host admits them); if Google refuses that
 * config, retries once with no config and reports `knockingConfirmed: false`.
 */
export async function createMeetSpace(accessToken: string, fetchImpl: typeof fetch = fetch): Promise<MeetSpace> {
  let knockingConfirmed = true
  let res = await post(accessToken, { config: { accessType: 'RESTRICTED' } }, fetchImpl)
  let err: GoogleError | null = res.ok ? null : await readError(res)

  if (err) {
    const retrying = worthRetryingWithoutConfig(res, err)
    logRefusal('restricted', res, err, retrying)
    if (retrying) {
      knockingConfirmed = false
      res = await post(accessToken, {}, fetchImpl)
      err = res.ok ? null : await readError(res)
      if (err) logRefusal('plain', res, err)
    }
  }

  if (err) {
    if (isPermissionFailure(res, err)) {
      throw new MeetPermissionError(`Google Meet refused the token (${res.status})`)
    }
    const reason = isServiceDisabled(err) ? ' SERVICE_DISABLED' : err.status ? ` ${err.status}` : ''
    throw new Error(`Google Meet API error (${res.status})${reason}`)
  }

  const data = (await res.json()) as { name?: unknown; meetingUri?: unknown; meetingCode?: unknown }
  if (typeof data.name !== 'string' || typeof data.meetingUri !== 'string' || typeof data.meetingCode !== 'string') {
    throw new Error('Google Meet API returned an incomplete space')
  }
  let meetingUrl: string | null
  try {
    meetingUrl = parseMeetingUrl(data.meetingUri)
  } catch {
    throw new Error('Google returned a non-Meet address')
  }
  if (!meetingUrl) throw new Error('Google returned a non-Meet address')
  return { spaceName: data.name, meetingUrl, meetingCode: data.meetingCode, knockingConfirmed }
}
