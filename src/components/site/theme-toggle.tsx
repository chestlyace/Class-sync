'use client'

import { Moon, Sun } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useLayoutEffect, useRef } from 'react'
import { storeSiteTheme, storedSiteTheme, systemSiteTheme } from '@/lib/site/theme'

/**
 * The public site's light/dark switch. The icon and the accessible name follow `data-site-theme`
 * through CSS (`site-theme-light-only` / `site-theme-dark-only` in globals.css), so the server and
 * the first client render are the same markup whatever the theme.
 */
export function ThemeToggle() {
  const t = useTranslations('site.theme')
  const ref = useRef<HTMLButtonElement>(null)

  // The layout's inline script only runs on a full page load. Coming in from another part of the
  // app (sign-in, say) mounts the public layout on the client, so apply the theme here too; and
  // while nothing is stored, keep following the system setting.
  useLayoutEffect(() => {
    const site = ref.current?.closest<HTMLElement>('[data-site]')
    if (!site) return
    site.setAttribute('data-site-theme', storedSiteTheme() ?? systemSiteTheme())
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const follow = () => {
      if (!storedSiteTheme()) site.setAttribute('data-site-theme', media.matches ? 'dark' : 'light')
    }
    // Safari before 14 only has the older addListener (gsap guards its media queries the same way).
    if ('addEventListener' in media) {
      media.addEventListener('change', follow)
      return () => media.removeEventListener('change', follow)
    }
    const legacy: MediaQueryList = media
    legacy.addListener(follow)
    return () => legacy.removeListener(follow)
  }, [])

  function toggle() {
    const site = ref.current?.closest<HTMLElement>('[data-site]')
    if (!site) return
    const current = site.getAttribute('data-site-theme') ?? systemSiteTheme()
    const next = current === 'dark' ? 'light' : 'dark'
    site.setAttribute('data-site-theme', next)
    storeSiteTheme(next)
  }

  return (
    <button
      ref={ref}
      type="button"
      onClick={toggle}
      className="relative flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-muted text-foreground transition-transform duration-150 ease-site after:absolute after:-inset-1 after:content-[''] active:scale-[0.92] motion-reduce:transition-none motion-reduce:active:scale-100"
    >
      <span className="site-theme-light-only">
        <Sun aria-hidden="true" className="size-[17px]" strokeWidth={2} />
        <span className="sr-only">{t('toDark')}</span>
      </span>
      <span className="site-theme-dark-only">
        <Moon aria-hidden="true" className="size-[17px]" strokeWidth={2} />
        <span className="sr-only">{t('toLight')}</span>
      </span>
    </button>
  )
}
