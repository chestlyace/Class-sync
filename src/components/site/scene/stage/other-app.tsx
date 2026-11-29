import { useTranslations } from 'next-intl'

/** The other app she glances at during the test (her class group chat), behind the test runner. */
export function OtherApp() {
  const t = useTranslations('site.scene.test.phone.otherApp')
  return (
    <div className="sw-card" data-cs="other-app">
      <div className="sw-head">{t('group')}</div>
      <span className="sw-b in">{t('incoming')}</span>
      <span className="sw-b out">{t('outgoing')}</span>
    </div>
  )
}
