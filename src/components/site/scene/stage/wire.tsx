import { useTranslations } from 'next-intl'

/**
 * The link between her phone and the lecturer's laptop (wide layout only): a line that draws itself
 * when the test starts, a pulse that runs along it with each answer, and the tag that shows while
 * she is offline. The test chapter lays the curve out for the viewport (layout.ts wireGeometry).
 */
export function Wire() {
  const t = useTranslations('site.scene.test.wire')
  return (
    <>
      <svg className="wire" data-cs="wire" aria-hidden="true">
        <path className="wire-base" data-cs="wire-base" pathLength={1} d="M0 0" />
        <path className="wire-pulse" data-cs="wire-pulse" pathLength={1} d="M0 0" />
      </svg>
      <span className="wire-tag" data-cs="wire-tag" aria-hidden="true">
        {t('noConnection')}
      </span>
    </>
  )
}
