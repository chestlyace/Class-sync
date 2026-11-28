import { InlineScript } from '@/components/inline-script'
import { MarketingFooter } from '@/components/site/marketing-footer'
import { MarketingNav } from '@/components/site/marketing-nav'
import { SITE_THEME_SCRIPT } from '@/lib/site/theme'
import { getSessionUser } from '@/server/auth/session'

/**
 * The public site: its own nav and footer, and a light/dark theme that stops at this wrapper (the
 * signed-in app stays light). The script sets `data-site-theme` before the content paints;
 * `suppressHydrationWarning` because that attribute is not in the server's markup.
 */
export default async function SiteLayout({ children }: LayoutProps<'/'>) {
  // Best effort, like the 404 page: a session lookup failure must not hide the page.
  const user = await getSessionUser().catch(() => null)
  return (
    <div data-site="" suppressHydrationWarning className="flex min-h-dvh flex-1 flex-col bg-background text-foreground">
      <InlineScript html={SITE_THEME_SCRIPT} />
      <MarketingNav signedIn={user !== null} />
      {children}
      <MarketingFooter />
    </div>
  )
}
