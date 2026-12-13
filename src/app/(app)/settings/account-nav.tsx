'use client'

import { Bell, Bot, Compass, Languages, MessageCircle, School, ShieldCheck, User, type LucideIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'

export type AccountSectionKey =
  | 'profile'
  | 'appearance'
  | 'notifications'
  | 'whatsapp'
  | 'security'
  | 'schools'
  | 'classes'
  | 'ai'
  | 'guides'

const ICONS: Record<AccountSectionKey, LucideIcon> = {
  profile: User,
  appearance: Languages,
  notifications: Bell,
  whatsapp: MessageCircle,
  security: ShieldCheck,
  schools: School,
  classes: School,
  ai: Bot,
  guides: Compass,
}

function hrefOf(key: AccountSectionKey): string {
  if (key === 'profile') return '/settings'
  // Lecturers and students share one page: its title follows the role.
  if (key === 'schools') return '/settings/classes'
  return `/settings/${key}`
}

/** The Account sections: a sticky column on desktop, a row that scrolls sideways on phones. */
export function AccountNav({ sections }: { sections: AccountSectionKey[] }) {
  const t = useTranslations('settings.nav')
  const pathname = usePathname()
  return (
    <nav
      aria-label={t('label')}
      className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] lg:sticky lg:top-24 lg:mx-0 lg:self-start lg:overflow-visible lg:px-0"
    >
      <ul className="flex w-max gap-1 lg:w-auto lg:flex-col">
        {sections.map((key) => {
          const href = hrefOf(key)
          const current = pathname === href
          const Icon = ICONS[key]
          return (
            <li key={key}>
              <Link
                href={href}
                aria-current={current ? 'page' : undefined}
                className={cn(
                  'flex h-10 items-center gap-2.5 rounded-full px-3.5 text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                  current ? 'bg-accent text-foreground' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <Icon aria-hidden="true" className="size-4 shrink-0" />
                {t(key)}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
