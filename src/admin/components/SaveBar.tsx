import { Button } from '../../components/Button'
import styles from '../studio.module.css'
import { useUnsavedChangesWarning } from './useUnsavedChangesWarning'
import { useStudioT } from '../i18n/StudioLanguage'

/** Sticky bar at the bottom of an editable page. */
export function SaveBar({
  dirty,
  saving,
  onSave,
  onDiscard,
  label,
  inline,
}: {
  dirty: boolean
  saving: boolean
  onSave: () => void
  onDiscard: () => void
  label?: string
  /** Inside a card (several forms on one page): not sticky, shown only with changes. */
  inline?: boolean
}) {
  const { t } = useStudioT()
  useUnsavedChangesWarning(dirty)
  if (inline && !dirty) return null
  return (
    <div className={inline ? styles.saveInline : styles.saveBar}>
      <p className={dirty ? styles.dirty : undefined} role="status">
        {dirty ? t('savebar.dirty') : t('savebar.clean')}
      </p>
      <div className={styles.row}>
        {dirty && (
          <Button variant="ghost" onClick={onDiscard} disabled={saving}>
            {t('savebar.discard')}
          </Button>
        )}
        <Button onClick={onSave} loading={saving} disabled={!dirty}>
          {label ?? t('common.save')}
        </Button>
      </div>
    </div>
  )
}
