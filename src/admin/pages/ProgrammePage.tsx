import { useState } from 'react'
import { Button } from '../../components/Button'
import { Dialog, DialogActions } from '../../components/Dialog'
import { SelectField, Switch, TextField } from '../../components/Form'
import { Icon } from '../../components/Icon'
import { IconButton } from '../../components/IconButton'
import { useToast } from '../../components/Toast'
import { mapsUrl } from '../../lib/maps'
import { formatDayLong, formatTime, joinLocal, splitLocal } from '../../lib/time'
import { useStudioT } from '../i18n/StudioLanguage'
import { useStudioConfirm } from '../i18n/useStudioConfirm'
import type { StudioKey } from '../i18n'
import { studioErrorMessage, useRows, useTableActions, type Row } from '../queries'
import { Badge, Bilingual, Card, Empty, PageHead, QueryState } from '../ui'
import { moveSort } from '../helpers'
import styles from '../studio.module.css'

type Event = Row<'events'>
type Draft = Omit<Event, 'id' | 'created_at' | 'starts_at' | 'sort'> & {
  id?: string
  date: string
  time: string
}

const KINDS: Array<{ value: string; label: StudioKey }> = [
  { value: 'traditional', label: 'programme.kindTraditional' },
  { value: 'civil', label: 'programme.kindCivil' },
  { value: 'church', label: 'programme.kindChurch' },
  { value: 'reception', label: 'programme.kindReception' },
  { value: 'party', label: 'programme.kindParty' },
  { value: 'other', label: 'programme.kindOther' },
]
const GROUPS: Array<{ value: string; label: StudioKey }> = [
  { value: 'traditional', label: 'programme.groupTraditional' },
  { value: 'yaounde', label: 'programme.groupYaounde' },
]

const blank: Draft = {
  kind: 'other',
  day_group: 'yaounde',
  title_fr: '',
  title_en: '',
  description_fr: '',
  description_en: '',
  dress_fr: '',
  dress_en: '',
  venue: '',
  city: '',
  maps_query: '',
  time_tbc: false,
  visible: true,
  date: '2027-02-20',
  time: '12:00',
}

export function ProgrammePage() {
  const events = useRows('events', [['starts_at'], ['sort']])
  const actions = useTableActions('events')
  const { t, lang } = useStudioT()
  const toast = useToast()
  const confirm = useStudioConfirm()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [error, setError] = useState<string | null>(null)
  const list = events.data ?? []

  const edit = (e: Event) => {
    const { date, time } = splitLocal(e.starts_at)
    const { id, created_at: _c, starts_at: _s, sort: _o, ...rest } = e
    setError(null)
    setDraft({ ...rest, id, date, time })
  }

  const save = async () => {
    if (!draft) return
    const starts_at = joinLocal(draft.date, draft.time)
    if (!draft.title_fr.trim()) return setError(t('programme.titleRequired'))
    if (!starts_at) return setError(t('programme.dateRequired'))
    const { id, date: _d, time: _t, ...fields } = draft
    const row = { ...fields, title_fr: fields.title_fr.trim(), starts_at }
    try {
      if (id) await actions.update.mutateAsync({ id, patch: row })
      else await actions.insert.mutateAsync({ ...row, sort: list.length + 1 })
      toast(t('programme.saved'))
      setDraft(null)
    } catch (err) {
      setError(studioErrorMessage(err))
    }
  }

  const remove = async (e: Event) => {
    if (!(await confirm({ title: t('contentPages.deleteTitle', { name: e.title_fr }), confirmLabel: t('common.delete'), danger: true }))) return
    actions.remove.mutate(e.id, { onError: (err) => toast(studioErrorMessage(err), 'error') })
  }

  const move = async (i: number, dir: -1 | 1) => {
    for (const p of moveSort(list, i, dir)) await actions.update.mutateAsync(p)
  }

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => draft && setDraft({ ...draft, [k]: v })

  return (
    <>
      <PageHead
        title={t('programme.title')}
        lede={t('programme.lede')}
        actions={
          <Button
            onClick={() => {
              setError(null)
              setDraft(blank)
            }}
          >
            <Icon name="plus" /> {t('programme.add')}
          </Button>
        }
      />
      <Card>
        <QueryState error={events.error} loading={events.isLoading} />
        {events.data && list.length === 0 && <Empty>{t('programme.empty')}</Empty>}
        <div className={styles.list}>
          {list.map((e, i) => (
            <div key={e.id} className={`${styles.item} ${e.visible ? '' : styles.dimmed}`}>
              <div className={styles.itemMain}>
                <strong>{e.title_fr}</strong>{' '}
                {e.time_tbc && <Badge tone="warn">{t('programme.timeTbc')}</Badge>}{' '}
                {!e.visible && <Badge>{t('contentPages.hidden')}</Badge>}
                <span className={styles.sub}>
                  {formatDayLong(e.starts_at, lang)} · {formatTime(e.starts_at, lang)}
                  {e.venue && ` · ${e.venue}`}
                  {e.city && `, ${e.city}`}
                </span>
                {e.dress_fr && <span className={styles.sub}>{t('programme.dress', { dress: e.dress_fr })}</span>}
              </div>
              <div className={styles.actions}>
                {mapsUrl(e.maps_query) && (
                  <IconButton icon="pin" size="sm" label={t('programme.testRoute')} onClick={() => window.open(mapsUrl(e.maps_query)!, '_blank', 'noopener')} />
                )}
                <IconButton icon="arrowUp" size="sm" label={t('common.moveUp')} disabled={i === 0} onClick={() => move(i, -1)} />
                <IconButton icon="arrowDown" size="sm" label={t('common.moveDown')} disabled={i === list.length - 1} onClick={() => move(i, 1)} />
                <IconButton icon="edit" size="sm" label={t('contentPages.editItem', { name: e.title_fr })} onClick={() => edit(e)} />
                <IconButton icon="trash" size="sm" label={t('contentPages.deleteItem', { name: e.title_fr })} onClick={() => remove(e)} />
              </div>
            </div>
          ))}
        </div>
        <p className={styles.hint}>{t('programme.orderHint')}</p>
      </Card>

      <Dialog open={Boolean(draft)} title={draft?.id ? t('programme.editTitle') : t('programme.newTitle')} wide onClose={() => setDraft(null)}>
        {draft && (
          <form
            className={styles.stack}
            onSubmit={(e) => {
              e.preventDefault()
              save()
            }}
          >
            <div className={styles.formGrid}>
              <SelectField look="box" label={t('programme.kind')} value={draft.kind} options={KINDS.map((o) => ({ ...o, label: t(o.label) }))} onChange={(v) => set('kind', v)} />
              <SelectField look="box" label={t('programme.section')} value={draft.day_group} options={GROUPS.map((o) => ({ ...o, label: t(o.label) }))} onChange={(v) => set('day_group', v)} />
            </div>
            <Bilingual label={t('contentPages.title')} required maxLength={120} fr={draft.title_fr} en={draft.title_en} onFr={(v) => set('title_fr', v)} onEn={(v) => set('title_en', v)} />
            <div className={styles.formGrid}>
              <TextField look="box" type="date" label={t('programme.date')} value={draft.date} required onChange={(e) => set('date', e.target.value)} />
              <TextField look="box" type="time" label={t('programme.time')} value={draft.time} required onChange={(e) => set('time', e.target.value)} />
            </div>
            <Switch label={t('programme.timeTbcSwitch')} checked={draft.time_tbc} onChange={(e) => set('time_tbc', e.target.checked)} />
            <div className={styles.formGrid}>
              <TextField look="box" label={t('programme.venue')} maxLength={160} value={draft.venue} onChange={(e) => set('venue', e.target.value)} />
              <TextField look="box" label={t('programme.city')} maxLength={120} value={draft.city} onChange={(e) => set('city', e.target.value)} />
            </div>
            <TextField
              look="box"
              label={t('programme.maps')}
              hint={
                mapsUrl(draft.maps_query) ? (
                  <a className="link" href={mapsUrl(draft.maps_query)!} target="_blank" rel="noreferrer">
                    {t('programme.mapsTest')}
                  </a>
                ) : (
                  t('programme.mapsHint')
                )
              }
              maxLength={300}
              value={draft.maps_query}
              onChange={(e) => set('maps_query', e.target.value)}
            />
            <Bilingual label={t('programme.description')} multiline rows={3} maxLength={1000} fr={draft.description_fr} en={draft.description_en} onFr={(v) => set('description_fr', v)} onEn={(v) => set('description_en', v)} />
            <Bilingual
              label={t('programme.dressLabel')}
              multiline
              rows={2}
              maxLength={1000}
              hint={t('programme.dressHint')}
              fr={draft.dress_fr}
              en={draft.dress_en}
              onFr={(v) => set('dress_fr', v)}
              onEn={(v) => set('dress_en', v)}
            />
            <Switch label={t('contentPages.visibleOnSite')} checked={draft.visible} onChange={(e) => set('visible', e.target.checked)} />
            {error && (
              <p className={styles.error} role="alert">
                {error}
              </p>
            )}
            <DialogActions>
              <Button variant="ghost" onClick={() => setDraft(null)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" loading={actions.insert.isPending || actions.update.isPending}>
                {t('common.save')}
              </Button>
            </DialogActions>
          </form>
        )}
      </Dialog>
    </>
  )
}
