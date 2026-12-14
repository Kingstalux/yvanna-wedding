import { Switch, TextField } from '../../components/Form'
import { useToast } from '../../components/Toast'
import { studioErrorMessage, useUpdateSettings } from '../queries'
import { Card, MediaField, PageHead, QueryState } from '../ui'
import { useSettingsForm } from '../useSettingsForm'
import { useStudioT } from '../i18n/StudioLanguage'
import styles from '../studio.module.css'

export function MusicPage() {
  const { values, set, bar, query } = useSettingsForm(['music_title', 'music_enabled'] as const)
  const update = useUpdateSettings()
  const toast = useToast()
  const { t } = useStudioT()

  return (
    <>
      <PageHead title={t('music.title')} lede={t('music.lede')} />
      <QueryState error={query.error} loading={query.isLoading} />
      {values && query.data && (
        <Card>
          <div className={styles.stack}>
            <MediaField
              label={t('music.file')}
              kind="audio"
              folder="music"
              path={query.data.music_path}
              hint={t('music.fileHint')}
              onChange={async (u) => {
                try {
                  await update.mutateAsync({ music_path: u?.path ?? null })
                  toast(u ? t('music.saved') : t('music.removed'))
                } catch (err) {
                  toast(studioErrorMessage(err), 'error')
                  throw err
                }
              }}
            />
            <TextField look="box" label={t('music.trackTitle')} maxLength={120} value={values.music_title} onChange={(e) => set('music_title', e.target.value)} />
            <Switch label={t('music.enabled')} checked={values.music_enabled} onChange={(e) => set('music_enabled', e.target.checked)} />
          </div>
          {bar({ inline: true })}
        </Card>
      )}
    </>
  )
}
