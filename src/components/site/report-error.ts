import * as Sentry from '@sentry/nextjs'

/**
 * A public-site script that failed and left the server's markup as it was (the scene's still
 * layout, the open fan of class cards): logged and sent to Sentry, as the app's error boundaries
 * do, instead of replacing the page with the error page.
 */
export function reportSiteError(error: unknown) {
  console.error(error)
  Sentry.captureException(error)
}
