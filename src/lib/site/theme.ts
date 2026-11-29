/**
 * Light and dark on the public site only. The choice lives in localStorage under this key and is
 * applied as `data-site-theme` on the public layout's `[data-site]` wrapper; with no stored choice
 * the site follows the system setting. The signed-in app never reads it.
 */
export const SITE_THEME_KEY = 'clasync-theme'

export type SiteTheme = 'light' | 'dark'

/** The visitor's stored choice, if any (storage can throw in private windows or when blocked). */
export function storedSiteTheme(): SiteTheme | null {
  try {
    const value = window.localStorage.getItem(SITE_THEME_KEY)
    return value === 'light' || value === 'dark' ? value : null
  } catch {
    return null
  }
}

export function systemSiteTheme(): SiteTheme {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function storeSiteTheme(theme: SiteTheme) {
  try {
    window.localStorage.setItem(SITE_THEME_KEY, theme)
  } catch {
    // Not remembered, but the page still switches.
  }
}

/**
 * Runs as the wrapper's first child while the HTML is parsed, so the content after it paints in
 * the right theme. A compile-time constant: InlineScript puts it in the page as is.
 */
export const SITE_THEME_SCRIPT = `(function(){var s=document.currentScript,el=s&&s.parentElement;if(!el)return;var t=null;try{t=localStorage.getItem(${JSON.stringify(SITE_THEME_KEY)})}catch(e){}if(t!=='light'&&t!=='dark'){t=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}el.setAttribute('data-site-theme',t)})()`
