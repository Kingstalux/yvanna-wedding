import { DressColours } from '../components/DressColours'
import { toColours } from '../colours'
import { Bilingual, Card, PageHead, QueryState } from '../ui'
import { useSettingsForm } from '../useSettingsForm'
import { useStudioT } from '../i18n/StudioLanguage'
import styles from '../studio.module.css'

const KEYS = ['intro_fr', 'intro_en', 'letter_fr', 'letter_en', 'dress_fr', 'dress_en', 'dress_traditional_fr', 'dress_traditional_en', 'dress_yaounde_fr', 'dress_yaounde_en', 'dress_colours'] as const

export function TextsPage() {
  const { t } = useStudioT()
  const { values, set, bar, query } = useSettingsForm(KEYS)
  const s = query.data

  return (
    <>
      <PageHead title={t('texts.title')} lede={t('texts.lede')} />
      <QueryState error={query.error} loading={query.isLoading} />
      {values && s && (
        <>
          <Card title={t('texts.intro')} lede={t('texts.introLede')}>
            <Bilingual label={t('contentPages.text')} multiline rows={5} maxLength={2000} fr={values.intro_fr} en={values.intro_en} onFr={(v) => set('intro_fr', v)} onEn={(v) => set('intro_en', v)} />
          </Card>
          <Card title={t('texts.letter')} lede={t('texts.letterLede')}>
            <Bilingual label={t('texts.letterLabel')} multiline rows={10} maxLength={5000} fr={values.letter_fr} en={values.letter_en} onFr={(v) => set('letter_fr', v)} onEn={(v) => set('letter_en', v)} />
          </Card>
          <Card title={t('texts.dress')} lede={t('texts.dressLede')}>
            <Bilingual label={t('texts.dressGeneral')} multiline rows={4} maxLength={2000} fr={values.dress_fr} en={values.dress_en} onFr={(v) => set('dress_fr', v)} onEn={(v) => set('dress_en', v)} />
            <Bilingual label={t('texts.dressDay1')} hint={t('texts.dressDay1Hint')} multiline rows={3} maxLength={1000} fr={values.dress_traditional_fr} en={values.dress_traditional_en} onFr={(v) => set('dress_traditional_fr', v)} onEn={(v) => set('dress_traditional_en', v)} />
            <Bilingual label={t('texts.dressDay2')} hint={t('texts.dressDay2Hint')} multiline rows={3} maxLength={1000} fr={values.dress_yaounde_fr} en={values.dress_yaounde_en} onFr={(v) => set('dress_yaounde_fr', v)} onEn={(v) => set('dress_yaounde_en', v)} />
            <h3>{t('texts.colours')}</h3>
            <p className={styles.lede}>{t('texts.coloursLede')}</p>
            <DressColours value={toColours(values.dress_colours)} onChange={(v) => set('dress_colours', v)} />
          </Card>
          {bar({
            validate: (v) =>
              toColours(v.dress_colours).some((c) => !c.name_fr.trim()) ? t('texts.colourNeedName') : null,
          })}
        </>
      )}
    </>
  )
}
