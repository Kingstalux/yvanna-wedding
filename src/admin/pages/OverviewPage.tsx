import { ButtonLink } from '../../components/Button'
import { Switch, TextAreaField, TextField } from '../../components/Form'
import { fromLocalInput, toLocalInput } from '../../lib/time'
import { usePreviewLink, useSettings, type SettingsRow } from '../queries'
import { Card, PageHead, QueryState } from '../ui'
import { useSettingsForm } from '../useSettingsForm'
import { useStudioT } from '../i18n/StudioLanguage'
import type { StudioKey } from '../i18n'
import styles from '../studio.module.css'

const KEYS = [
  'first_name',
  'second_name',
  'countdown_at',
  'rsvp_deadline',
  'close_replies',
  'show_intro',
  'show_story',
  'show_programme',
  'show_rapa',
  'show_gallery',
  'show_letter',
  'show_gifts',
  'show_dress',
  'show_table',
  'show_tablemates',
  'show_rsvp',
  'show_wishes',
  'show_donation',
  'theme',
  'wa_template_fr',
  'wa_template_en',
] as const

type Key = (typeof KEYS)[number]
type ShowKey = Extract<Key, `show_${string}`>

const SECTIONS: Array<[ShowKey, StudioKey]> = [
  ['show_intro', 'settings.sectionIntro'],
  ['show_story', 'settings.sectionStory'],
  ['show_programme', 'settings.sectionProgramme'],
  ['show_rapa', 'settings.sectionRapa'],
  ['show_gallery', 'settings.sectionGallery'],
  ['show_letter', 'settings.sectionLetter'],
  ['show_gifts', 'settings.sectionGifts'],
  ['show_donation', 'settings.sectionDonation'],
  ['show_dress', 'settings.sectionDress'],
  ['show_table', 'settings.sectionTable'],
  ['show_rsvp', 'settings.sectionRsvp'],
  ['show_wishes', 'settings.sectionWishes'],
]

const DEFAULT_COLOURS = { purple: '#4b2377', gold: '#c9a227', ivory: '#fffdf8' }
const COLOUR_LABELS: Record<keyof typeof DEFAULT_COLOURS, StudioKey> = {
  purple: 'settings.purple',
  gold: 'settings.gold',
  ivory: 'settings.ivory',
}
type Theme = Partial<Record<keyof typeof DEFAULT_COLOURS, string>>

/** The studio's home: the couple, dates, sections shown, colours and the WhatsApp message. */
export function OverviewPage() {
  const { t } = useStudioT()
  const { values, set, bar, query } = useSettingsForm(KEYS)
  const preview = usePreviewLink().data
  const saved = useSettings().data
  if (!values) return <QueryState error={query.error} loading={query.isLoading} />
  const theme = (values.theme ?? {}) as Theme

  const validate = (v: Pick<SettingsRow, Key>) => {
    if (!v.first_name.trim() || !v.second_name.trim()) return t('settings.namesRequired')
    if (!v.wa_template_fr.includes('{link}')) return t('settings.waFrLink')
    if (v.wa_template_en && !v.wa_template_en.includes('{link}')) return t('settings.waEnLink')
    return null
  }

  return (
    <>
      <PageHead
        title={t('overview.title')}
        lede={saved ? t('overview.lede', { first: saved.first_name, second: saved.second_name }) : undefined}
        actions={
          preview && (
            <ButtonLink href={preview} target="_blank" rel="noreferrer" variant="ghost">
              {t('overview.preview')}
            </ButtonLink>
          )
        }
      />

      <Card title={t('settings.coupleCard')}>
        <div className={styles.formGrid}>
          <TextField look="box" label={t('settings.firstName')} maxLength={60} value={values.first_name} onChange={(e) => set('first_name', e.target.value)} />
          <TextField look="box" label={t('settings.secondName')} maxLength={60} value={values.second_name} onChange={(e) => set('second_name', e.target.value)} />
          <TextField
            look="box"
            type="datetime-local"
            label={t('settings.countdown')}
            value={toLocalInput(values.countdown_at)}
            onChange={(e) => {
              const iso = fromLocalInput(e.target.value)
              if (iso) set('countdown_at', iso)
            }}
          />
          <TextField
            look="box"
            type="date"
            label={t('settings.deadline')}
            hint={t('settings.deadlineHint')}
            value={values.rsvp_deadline ?? ''}
            onChange={(e) => set('rsvp_deadline', e.target.value || null)}
          />
        </div>
        <Switch
          className={styles.closeSwitch}
          label={t('settings.closeReplies')}
          checked={values.close_replies}
          onChange={(e) => set('close_replies', e.target.checked)}
        />
      </Card>

      <Card title={t('settings.sectionsCard')}>
        <div className={styles.grid3} style={{ gap: 10 }}>
          {SECTIONS.map(([key, label]) => (
            <Switch key={key} label={t(label)} checked={values[key]} onChange={(e) => set(key, e.target.checked)} />
          ))}
        </div>
        <Switch
          className={styles.closeSwitch}
          label={t('settings.showTablemates')}
          checked={values.show_tablemates}
          disabled={!values.show_table}
          onChange={(e) => set('show_tablemates', e.target.checked)}
        />
      </Card>

      <Card title={t('settings.colours')} lede={t('settings.coloursLede')}>
        <div className={styles.row} style={{ gap: 24 }}>
          {(Object.keys(DEFAULT_COLOURS) as Array<keyof typeof DEFAULT_COLOURS>).map((k) => (
            <label key={k} className={styles.row} style={{ gap: 10 }}>
              <input
                type="color"
                value={theme[k] ?? DEFAULT_COLOURS[k]}
                onChange={(e) => set('theme', { ...theme, [k]: e.target.value })}
              />
              {t(COLOUR_LABELS[k])}
            </label>
          ))}
          <button type="button" className="link" style={{ background: 'none', border: 0, cursor: 'pointer', font: 'inherit' }} onClick={() => set('theme', {})}>
            {t('settings.resetColours')}
          </button>
        </div>
      </Card>

      <Card
        title={t('settings.waCard')}
        lede={t('settings.waLede')}
      >
        <div className={styles.bilingual}>
          <TextAreaField look="box" label={t('common.french')} rows={9} maxLength={1500} value={values.wa_template_fr} onChange={(e) => set('wa_template_fr', e.target.value)} />
          <TextAreaField
            look="box"
            label={t('settings.waEnLabel')}
            rows={9}
            maxLength={1500}
            value={values.wa_template_en}
            onChange={(e) => set('wa_template_en', e.target.value)}
          />
        </div>
      </Card>

      {bar({ validate })}
    </>
  )
}
