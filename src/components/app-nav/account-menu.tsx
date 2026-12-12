'use client'

import { Bell, Compass, Languages, LogOut, User } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useSignOut } from '@/components/use-sign-out'
import { initials } from '@/lib/person-name'
import { MenuItem } from './menu-item'

/** The avatar: account, notifications, language and theme, guides, sign out. */
export function AccountMenu({ name, email }: { name: string; email: string }) {
  const t = useTranslations('nav.accountMenu')
  const { signOut, pending } = useSignOut()
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        data-tour="settings"
        aria-label={t('open', { name })}
        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-foreground font-mono text-[13px] font-semibold text-background transition-transform outline-none hover:scale-104 focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:transition-none"
      >
        <span aria-hidden="true">{initials(name)}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={10} className="w-80 rounded-[22px] p-2">
        <div className="flex flex-col px-2.5 pt-2.5 pb-2">
          <span className="truncate font-semibold">{name}</span>
          <span className="truncate text-[13.5px] text-muted-foreground">{email}</span>
        </div>
        <DropdownMenuSeparator className="mx-1 my-1.5" />
        <MenuItem icon={User} title={t('account')} href="/settings" />
        <MenuItem icon={Bell} title={t('notifications')} href="/settings#notifications" />
        <MenuItem icon={Languages} title={t('appearance')} href="/settings#preferences" />
        <MenuItem icon={Compass} title={t('guides')} href="/settings#guides" />
        <DropdownMenuSeparator className="mx-1 my-1.5" />
        <MenuItem icon={LogOut} title={pending ? t('signingOut') : t('signOut')} onSelect={() => void signOut()} />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
