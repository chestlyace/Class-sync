import { useTranslations } from 'next-intl'

/**
 * The Excel file that drops out of the laptop when the lecturer exports the class's CA. Its gate
 * shows it only from the export to the end of the chapter (applyState).
 */
export function ExcelFile() {
  const t = useTranslations('site.scene.ca.excel')
  return (
    <div className="ac-gate" data-cs="excel-gate">
      <div className="xls" data-cs="excel" aria-hidden="true">
        <div className="xls-in">
          <div className="xls-top">{t('tag')}</div>
          <div className="xls-grid" />
          <b>{t('fileName')}</b>
          <small>{t('contents')}</small>
        </div>
      </div>
    </div>
  )
}
