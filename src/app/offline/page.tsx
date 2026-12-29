import { RotateCw, WifiOff } from 'lucide-react'
import { Logo } from '@/components/logo'
import { Panel } from '@/components/page-header'
import { buttonVariants } from '@/components/ui/button'
import en from '../../../messages/en.json'
import fr from '../../../messages/fr.json'

export const metadata = { title: `${en.offline.title} · ${fr.offline.title}` }

/**
 * What the service worker shows when a page can't load for lack of a connection (public/sw.js
 * caches this page at install). It is served under the URL that failed, often without its
 * scripts, so "Try again" is a plain link to that same URL: it works without JavaScript. The saved
 * copy outlives a change of language or account, so it is always in both languages.
 */
export default function OfflinePage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-8 px-4 py-16">
      <Logo className="h-7" />
      <Panel className="flex flex-col items-start gap-5">
        <WifiOff aria-hidden="true" className="size-6 text-muted-foreground" />
        <div lang="en" className="flex flex-col gap-2">
          <h1 className="font-display text-5xl leading-[0.95] tracking-[0.01em]">{en.offline.title}</h1>
          <p className="text-muted-foreground">{en.offline.body}</p>
        </div>
        <div lang="fr" className="flex flex-col gap-2">
          <h2 className="font-display text-5xl leading-[0.95] tracking-[0.01em]">{fr.offline.title}</h2>
          <p className="text-muted-foreground">{fr.offline.body}</p>
        </div>
        {/* An empty href is the current page: following it reloads whatever failed. */}
        <a href="" className={buttonVariants()}>
          <RotateCw aria-hidden="true" />
          {en.offline.retry} · <span lang="fr">{fr.offline.retry}</span>
        </a>
      </Panel>
    </main>
  )
}
