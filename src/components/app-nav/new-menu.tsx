'use client'

import { BookOpen, BookOpenText, ClipboardCheck, KeyRound, ListChecks, NotebookPen, Plus, School, Users } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { usePathname } from 'next/navigation'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { courseIdFrom } from '@/components/guides/guides'
import { MenuItem } from './menu-item'

const label = 'px-2.5 pt-2.5 pb-1.5 font-mono text-[11.5px] font-semibold tracking-[0.1em] text-muted-foreground uppercase'

/** Lecturers' New menu: what they can create, plus the current course's own actions on a course page. */
export function NewMenu() {
  const t = useTranslations('nav.newMenu')
  const courseId = courseIdFrom(usePathname())
  const course = courseId ? `/courses/${encodeURIComponent(courseId)}` : null
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="contrast" data-tour="new-menu" className="max-md:size-10 max-md:px-0" aria-label={t('open')}>
          <Plus aria-hidden="true" data-icon="inline-start" />
          <span className="max-md:hidden">{t('open')}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={10} className="w-80 rounded-[22px] p-2">
        {course && (
          <>
            <DropdownMenuLabel className={label}>{t('inCourse')}</DropdownMenuLabel>
            <MenuItem icon={ClipboardCheck} title={t('startCheckIn')} href={`${course}/attendance`} />
            <MenuItem icon={ListChecks} title={t('test')} href={`${course}/tests/new`} />
            <MenuItem icon={NotebookPen} title={t('assignment')} href={`${course}/assignments/new`} />
            <MenuItem icon={BookOpenText} title={t('notes')} href={`${course}/notes/new`} />
            <DropdownMenuSeparator className="mx-1 my-1.5" />
          </>
        )}
        <DropdownMenuLabel className={label}>{t('create')}</DropdownMenuLabel>
        <MenuItem icon={BookOpen} title={t('course')} hint={t('courseHint')} href="/courses/new" />
        <MenuItem icon={Users} title={t('class')} hint={t('classHint')} href="/classes/new" />
        <MenuItem icon={School} title={t('school')} hint={t('schoolHint')} href="/schools/new" />
        <DropdownMenuSeparator className="mx-1 my-1.5" />
        <MenuItem icon={KeyRound} title={t('joinColleague')} hint={t('joinColleagueHint')} href="/join" />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
