import { Plus } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { ErrorState } from '@/components/error-state'
import { Panel } from '@/components/page-header'
import { buttonVariants } from '@/components/ui/button'
import { listMyClasses } from '@/server/classes/service'
import { getSchool } from '@/server/schools/service'
import { loadPage } from '../../load-page'
import { AccountSection } from '../account-section'
import { AddMatriculeForm, SchoolLocationButton } from '../settings-forms'

export async function generateMetadata() {
  const t = await getTranslations('settings.nav')
  return { title: t('classes') }
}

export default async function ClassesPage() {
  const t = await getTranslations('settings')
  const data = await loadPage(async (ctx) => {
    const classes = await listMyClasses(ctx)
    if (ctx.user.role !== 'lecturer') return { lecturer: false as const, classes }
    const schoolIds = [...new Set(classes.map((c) => c.schoolId))]
    const schools = await Promise.all(schoolIds.map((id) => getSchool(ctx, id)))
    return {
      lecturer: true as const,
      classes,
      schools: schools.map((school) => ({ school, classes: classes.filter((c) => c.schoolId === school.id) })),
    }
  })
  if (!data.ok) return <ErrorState code={data.code} />

  if (data.data.lecturer) {
    const { schools } = data.data
    return (
      <AccountSection id="where-you-teach" title={t('schools.title')}>
        {schools.length === 0 ? (
          <Panel>
            <p className="text-muted-foreground">{t('schools.empty')}</p>
          </Panel>
        ) : (
          <ul className="flex flex-col gap-3">
            {schools.map(({ school, classes: schoolClasses }) => {
              const located = school.latitude !== null && school.longitude !== null
              return (
                <li key={school.id}>
                  <Panel className="flex flex-col gap-3">
                    <h3 className="font-semibold">
                      {school.name} <span className="font-normal text-muted-foreground">· {school.town}</span>
                    </h3>
                    <ul className="flex flex-col gap-1">
                      {schoolClasses.map((cls) => (
                        <li key={cls.id}>
                          <Link
                            href={`/classes/${encodeURIComponent(cls.id)}`}
                            className="text-sm text-subtle hover:text-primary hover:underline"
                          >
                            {cls.name} · {cls.academicYear}
                          </Link>
                        </li>
                      ))}
                    </ul>
                    {located ? (
                      <p className="text-[13px] text-muted-foreground">{t('schools.located', { radius: school.radiusM })}</p>
                    ) : (
                      <div className="flex flex-col gap-2">
                        <p className="text-[13px] text-late">{t('schools.notLocated')}</p>
                        <SchoolLocationButton schoolId={school.id} />
                      </div>
                    )}
                  </Panel>
                </li>
              )
            })}
          </ul>
        )}
        <Link href="/schools/new" className={`${buttonVariants({ variant: 'outline' })} self-start`}>
          <Plus aria-hidden="true" data-icon="inline-start" />
          {t('schools.add')}
        </Link>
      </AccountSection>
    )
  }

  const { classes } = data.data
  return (
    <AccountSection id="my-classes" title={t('classes.title')} description={t('classes.matriculeHint')}>
      {classes.length === 0 ? (
        <Panel>
          <p className="text-muted-foreground">{t('classes.empty')}</p>
        </Panel>
      ) : (
        <ul className="flex flex-col gap-3">
          {classes.map((cls) => (
            <li key={cls.id}>
              <Panel className="flex flex-col gap-0.5">
                <span className="font-semibold">{cls.name}</span>
                <span className="text-sm text-muted-foreground">
                  {cls.schoolName} · {cls.academicYear}
                </span>
                {cls.myMatricule ? (
                  <span className="font-mono text-xs tracking-[0.04em] text-subtle uppercase">
                    {t('classes.matricule', { matricule: cls.myMatricule })}
                  </span>
                ) : (
                  <>
                    <span className="text-sm text-muted-foreground">{t('classes.noMatricule')}</span>
                    <AddMatriculeForm classId={cls.id} />
                  </>
                )}
              </Panel>
            </li>
          ))}
        </ul>
      )}
      <Link href="/join" className={`${buttonVariants({ variant: 'outline' })} self-start`}>
        <Plus aria-hidden="true" data-icon="inline-start" />
        {t('classes.join')}
      </Link>
    </AccountSection>
  )
}
