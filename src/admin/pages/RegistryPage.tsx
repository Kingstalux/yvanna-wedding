import { useMemo, useState } from 'react'
import { Button } from '../../components/Button'
import { Dialog, DialogActions } from '../../components/Dialog'
import { SelectField, Switch } from '../../components/Form'
import { Icon } from '../../components/Icon'
import { IconButton } from '../../components/IconButton'
import { useToast } from '../../components/Toast'
import { mediaUrl } from '../../lib/media'
import { formatFcfa, formatPayNumber } from '../../lib/rapa'
import { supabase } from '../../lib/supabase'
import { removeMedia } from '../../lib/upload'
import { useStudioT } from '../i18n/StudioLanguage'
import { useStudioConfirm } from '../i18n/useStudioConfirm'
import { studioErrorMessage, useGuestList, useRows, useRpc, useSettings, useTableActions, type Row } from '../queries'
import { Badge, Bilingual, Card, Empty, MediaField, PageHead, QueryState } from '../ui'
import { formatStamp, moveSort } from '../helpers'
import styles from '../studio.module.css'

type Gift = Row<'registry_gifts'>
type GiftDraft = Omit<Gift, 'id' | 'created_at' | 'sort'> & { id?: string }

/** A category being added (no id) or renamed. */
type CatDraft = { id?: string; name_fr: string; name_en: string }
/** Which gifts to list: all, one category (its id), or those without one. */
type CatFilter = 'all' | 'none' | string

const blankGift: GiftDraft = {
  title_fr: '',
  title_en: '',
  description_fr: '',
  description_en: '',
  category_id: null,
  photo_path: null,
  available: true,
}

type Tab = 'gifts' | 'donations'
const NETWORK: Record<string, string> = { mtn: 'MTN Mobile Money', orange: 'Orange Money' }
const loadXlsx = () => import('xlsx')

export function RegistryPage() {
  const { t } = useStudioT()
  const [tab, setTab] = useState<Tab>('gifts')
  const gifts = useRows('registry_gifts', [['sort'], ['created_at']])
  const donations = useRows('gift_donations', [['created_at', false]])

  return (
    <>
      <PageHead
        title={t('registry.title')}
        lede={tab === 'gifts' ? t('registry.lede') : t('registry.donationsLede')}
      />
      <div className={styles.filters} role="tablist" aria-label={t('registry.tabs')} style={{ marginBottom: 20 }}>
        {(['gifts', 'donations'] as Tab[]).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} aria-pressed={tab === k} onClick={() => setTab(k)}>
            {k === 'gifts'
              ? t('registry.tabGifts', { n: gifts.data?.length ?? 0 })
              : t('registry.tabDonations', { n: donations.data?.length ?? 0 })}
          </button>
        ))}
      </div>
      {tab === 'gifts' ? <GiftsTab /> : <DonationsTab />}
    </>
  )
}

/* ---------------- Donations ---------------- */

function DonationsTab() {
  const { t } = useStudioT()
  const donations = useRows('gift_donations', [['created_at', false]])
  const guests = useGuestList()
  const settings = useSettings().data
  const actions = useTableActions('gift_donations')
  const toast = useToast()
  const confirm = useStudioConfirm()
  const all = useMemo(() => donations.data ?? [], [donations.data])
  const names = useMemo(() => new Map((guests.data ?? []).map((g) => [g.id, g.display_name ?? g.name])), [guests.data])
  const total = all.reduce((n, d) => n + (d.received ? (d.amount ?? 0) : 0), 0)

  const toggle = (d: Row<'gift_donations'>) =>
    actions.update.mutate(
      { id: d.id, patch: { received: !d.received } },
      {
        onSuccess: () => toast(t(d.received ? 'registry.markedUnreceived' : 'registry.markedReceived')),
        onError: (e) => toast(studioErrorMessage(e), 'error'),
      },
    )

  const remove = async (d: Row<'gift_donations'>) => {
    const ok = await confirm({
      title: t('registry.deleteDonationTitle'),
      message: t('registry.deleteDonationText', { name: d.author_name }),
      confirmLabel: t('common.delete'),
      danger: true,
    })
    if (ok) actions.remove.mutate(d.id, { onError: (e) => toast(studioErrorMessage(e), 'error') })
  }

  const exportXlsx = async () => {
    const XLSX = await loadXlsx()
    const rows = all.map((d) => ({
      [t('registry.x.date')]: formatStamp(d.created_at),
      [t('registry.x.name')]: d.author_name,
      [t('registry.x.invitation')]: d.guest_id ? (names.get(d.guest_id) ?? '') : '',
      [t('registry.x.network')]: NETWORK[d.method] ?? d.method,
      [t('registry.x.number')]: formatPayNumber(d.payment_number),
      [t('registry.x.amount')]: d.amount ?? '',
      [t('registry.x.message')]: d.message,
      [t('registry.x.received')]: d.received ? t('common.yes') : t('common.no'),
    }))
    const book = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(rows), t('registry.donations').slice(0, 31))
    XLSX.writeFile(book, `${t('registry.x.file')}-${new Date().toISOString().slice(0, 10)}.xlsx`)
  }

  return (
    <Card
      title={t('registry.donations')}
      lede={total > 0 ? t('registry.total', { amount: formatFcfa(total) }) : undefined}
      actions={
        <Button size="sm" variant="ghost" onClick={exportXlsx} disabled={!all.length}>
          <Icon name="download" /> {t('common.export')}
        </Button>
      }
    >
      {settings && !settings.show_donation && <p className={styles.hint}>{t('registry.donationsOff')}</p>}
      <QueryState error={donations.error} loading={donations.isLoading} />
      {donations.data && all.length === 0 && <Empty>{t('registry.donationsEmpty')}</Empty>}
      <div className={styles.list}>
        {all.map((d) => (
          <div key={d.id} className={styles.item}>
            <div className={styles.itemMain}>
              <strong>{d.author_name}</strong>{' '}
              {d.received ? <Badge tone="ok">{t('registry.received')}</Badge> : <Badge tone="warn">{t('registry.toConfirm')}</Badge>}
              <span className={styles.sub}>
                {formatStamp(d.created_at)}
                {d.guest_id && names.get(d.guest_id) && names.get(d.guest_id) !== d.author_name && ` · ${names.get(d.guest_id)}`}
              </span>
              <span className={styles.sub}>
                <strong>{d.amount != null ? formatFcfa(d.amount) : t('registry.amountUnknown')}</strong> ·{' '}
                {t('registry.sentTo', { number: formatPayNumber(d.payment_number), network: NETWORK[d.method] ?? d.method })}
              </span>
              {d.message && (
                <p className={styles.message} style={{ marginTop: 8 }}>
                  {d.message}
                </p>
              )}
            </div>
            <div className={styles.actions}>
              <Switch label={t('registry.markReceived')} checked={d.received} disabled={actions.update.isPending} onChange={() => toggle(d)} />
              <IconButton icon="trash" size="sm" label={t('common.delete')} onClick={() => remove(d)} />
            </div>
          </div>
        ))}
      </div>
    </Card>
  )
}

/* ---------------- Gift list ---------------- */

function GiftsTab() {
  const { t } = useStudioT()
  const gifts = useRows('registry_gifts', [['sort'], ['created_at']])
  const categories = useRows('gift_categories', [['sort'], ['name_fr']])
  const reservations = useRows('gift_reservations', [['created_at', false]])
  const guests = useGuestList()
  const giftActions = useTableActions('registry_gifts')
  const catActions = useTableActions('gift_categories')
  const cancel = useRpc((a: { gift: string; guest: string }) =>
    supabase.from('gift_reservations').delete().eq('gift_id', a.gift).eq('guest_id', a.guest),
  )
  const toast = useToast()
  const confirm = useStudioConfirm()
  const [draft, setDraft] = useState<GiftDraft | null>(null)
  const [original, setOriginal] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [catEdit, setCatEdit] = useState<CatDraft | null>(null)
  const [filter, setFilter] = useState<CatFilter>('all')

  const list = gifts.data ?? []
  const cats = categories.data ?? []
  const current = cats.find((c) => c.id === filter) ?? null
  const uncategorised = list.filter((g) => !g.category_id).length
  // A deleted category, or "no category" once empty, falls back to "all".
  const active: CatFilter = current || (filter === 'none' && uncategorised > 0) ? filter : 'all'
  const shown = list.filter((g) => (active === 'all' ? true : active === 'none' ? !g.category_id : g.category_id === active))
  const names = useMemo(() => new Map((guests.data ?? []).map((g) => [g.id, g.display_name ?? g.name])), [guests.data])
  const resByGift = useMemo(() => {
    const m = new Map<string, Row<'gift_reservations'>[]>()
    for (const r of reservations.data ?? []) m.set(r.gift_id, [...(m.get(r.gift_id) ?? []), r])
    return m
  }, [reservations.data])
  const catName = (id: string | null) => cats.find((c) => c.id === id)?.name_fr

  const set = <K extends keyof GiftDraft>(k: K, v: GiftDraft[K]) => setDraft((d) => (d ? { ...d, [k]: v } : d))

  const save = async () => {
    if (!draft) return
    if (!draft.title_fr.trim()) return setError(t('registry.nameFrRequired'))
    const { id, ...row } = draft
    try {
      if (id) await giftActions.update.mutateAsync({ id, patch: row })
      else await giftActions.insert.mutateAsync({ ...row, sort: Math.max(0, ...list.map((g) => g.sort)) + 1 })
      if (original && original !== row.photo_path) await removeMedia(original)
      toast(t('registry.saved'))
      setDraft(null)
    } catch (err) {
      setError(studioErrorMessage(err))
    }
  }

  const removeGift = async (g: Gift) => {
    const n = resByGift.get(g.id)?.length ?? 0
    const ok = await confirm({
      title: t('registry.deleteTitle', { name: g.title_fr }),
      message: n ? t('registry.deleteText', { n }) : undefined,
      confirmLabel: t('common.delete'),
      danger: true,
    })
    if (!ok) return
    try {
      await giftActions.remove.mutateAsync(g.id)
      await removeMedia(g.photo_path)
    } catch (err) {
      toast(studioErrorMessage(err), 'error')
    }
  }

  const cancelReservation = async (r: Row<'gift_reservations'>, gift: Gift) => {
    const ok = await confirm({
      title: t('registry.cancelTitle'),
      message: t('registry.cancelText', { name: names.get(r.guest_id) ?? t('registry.thisGuest'), gift: gift.title_fr }),
      confirmLabel: t('registry.cancelConfirm'),
      cancelLabel: t('registry.keep'),
      danger: true,
    })
    if (!ok) return
    cancel.mutate({ gift: r.gift_id, guest: r.guest_id }, { onSuccess: () => toast(t('registry.cancelled')), onError: (e) => toast(studioErrorMessage(e), 'error') })
  }

  const saveCategory = async () => {
    if (!catEdit) return
    const row = { name_fr: catEdit.name_fr.trim(), name_en: catEdit.name_en.trim() }
    if (!row.name_fr) return
    try {
      if (catEdit.id) await catActions.update.mutateAsync({ id: catEdit.id, patch: row })
      else {
        const added = await catActions.insert.mutateAsync({ ...row, sort: Math.max(0, ...cats.map((c) => c.sort)) + 1 })
        setFilter(added.id)
      }
      setCatEdit(null)
    } catch (err) {
      toast(studioErrorMessage(err), 'error')
    }
  }

  const removeCategory = async (c: Row<'gift_categories'>) => {
    const ok = await confirm({
      title: t('registry.deleteCatTitle', { name: c.name_fr }),
      message: t('registry.deleteCatText'),
      confirmLabel: t('common.delete'),
      danger: true,
    })
    if (!ok) return
    catActions.remove.mutate(c.id, {
      onSuccess: () => setFilter('all'),
      onError: (e) => toast(studioErrorMessage(e), 'error'),
    })
  }

  // Moves within the list shown: swapping two neighbours keeps the overall order sound.
  const move = async (i: number, dir: -1 | 1) => {
    try {
      for (const p of moveSort(shown, i, dir)) await giftActions.update.mutateAsync(p)
    } catch (err) {
      toast(studioErrorMessage(err), 'error')
    }
  }

  const chip = (f: CatFilter, label: string, n: number) => (
    <button key={f} type="button" aria-pressed={active === f} onClick={() => setFilter(f)}>
      {label} ({n})
    </button>
  )

  return (
    <>
      <Card
        title={t('registry.gifts')}
        actions={
          <Button
            size="sm"
            onClick={() => {
              setError(null)
              setOriginal(null)
              setDraft({ ...blankGift, category_id: current?.id ?? null })
            }}
          >
            <Icon name="plus" /> {t('registry.add')}
          </Button>
        }
      >
        <div className={styles.catBar}>
          <div className={styles.filters} role="group" aria-label={t('registry.filterCategory')}>
            {chip('all', t('registry.allGifts'), list.length)}
            {cats.map((c) => chip(c.id, c.name_fr, list.filter((g) => g.category_id === c.id).length))}
            {uncategorised > 0 && chip('none', t('registry.noCategory'), uncategorised)}
            <button type="button" className={styles.addChip} onClick={() => setCatEdit({ name_fr: '', name_en: '' })}>
              <Icon name="plus" size={14} /> {t('registry.addCategory')}
            </button>
          </div>
          {current && (
            <div className={styles.actions}>
              <IconButton
                icon="edit"
                size="sm"
                label={t('registry.rename', { name: current.name_fr })}
                onClick={() => setCatEdit({ id: current.id, name_fr: current.name_fr, name_en: current.name_en })}
              />
              <IconButton icon="trash" size="sm" label={t('registry.delete', { name: current.name_fr })} onClick={() => removeCategory(current)} />
            </div>
          )}
        </div>
        <QueryState error={gifts.error || categories.error} loading={gifts.isLoading} />
        {gifts.data && list.length === 0 && <Empty>{t('registry.empty')}</Empty>}
        {gifts.data && list.length > 0 && shown.length === 0 && <Empty>{t('registry.emptyCategory')}</Empty>}
        <div className={styles.list}>
          {shown.map((g, i) => {
            const res = resByGift.get(g.id) ?? []
            return (
              <div key={g.id} className={`${styles.item} ${g.available ? '' : styles.dimmed}`}>
                {mediaUrl(g.photo_path) ? <img className={styles.thumb} src={mediaUrl(g.photo_path)!} alt="" /> : <span className={styles.thumb} />}
                <div className={styles.itemMain}>
                  <strong>{g.title_fr}</strong>{' '}
                  {res.length > 0 ? (
                    <Badge tone="gold">{t('registry.reservations', { n: res.length })}</Badge>
                  ) : (
                    <Badge>{t('registry.notReserved')}</Badge>
                  )}{' '}
                  {!g.available && <Badge>{t('registry.hidden')}</Badge>}
                  {active === 'all' && <span className={styles.sub}>{catName(g.category_id) ?? t('registry.noCategory')}</span>}
                  {res.map((r) => (
                    <span key={r.guest_id} className={styles.sub}>
                      {t('registry.reservedBy', { name: names.get(r.guest_id) ?? t('registry.removedGuest'), date: formatStamp(r.created_at) })} ·{' '}
                      <button type="button" className="link" style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', font: 'inherit' }} onClick={() => cancelReservation(r, g)}>
                        {t('registry.cancel')}
                      </button>
                    </span>
                  ))}
                </div>
                <div className={styles.actions}>
                  <IconButton icon="arrowUp" size="sm" label={t('common.moveUp')} disabled={i === 0} onClick={() => move(i, -1)} />
                  <IconButton icon="arrowDown" size="sm" label={t('common.moveDown')} disabled={i === shown.length - 1} onClick={() => move(i, 1)} />
                  <IconButton
                    icon="edit"
                    size="sm"
                    label={t('registry.edit', { name: g.title_fr })}
                    onClick={() => {
                      const { created_at: _c, sort: _s, ...rest } = g
                      setError(null)
                      setOriginal(g.photo_path)
                      setDraft(rest)
                    }}
                  />
                  <IconButton icon="trash" size="sm" label={t('registry.delete', { name: g.title_fr })} onClick={() => removeGift(g)} />
                </div>
              </div>
            )
          })}
        </div>
      </Card>


      <Dialog open={Boolean(catEdit)} title={t(catEdit?.id ? 'registry.renameTitle' : 'registry.addCategoryTitle')} onClose={() => setCatEdit(null)}>
        {catEdit && (
          <form
            className={styles.stack}
            onSubmit={(e) => {
              e.preventDefault()
              saveCategory()
            }}
          >
            <Bilingual label={t('registry.name')} required maxLength={40} fr={catEdit.name_fr} en={catEdit.name_en} onFr={(v) => setCatEdit({ ...catEdit, name_fr: v })} onEn={(v) => setCatEdit({ ...catEdit, name_en: v })} />
            <DialogActions>
              <Button variant="ghost" onClick={() => setCatEdit(null)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" loading={catActions.update.isPending || catActions.insert.isPending}>
                {t('common.save')}
              </Button>
            </DialogActions>
          </form>
        )}
      </Dialog>

      <Dialog open={Boolean(draft)} title={t(draft?.id ? 'registry.editTitle' : 'registry.newTitle')} wide onClose={() => setDraft(null)}>
        {draft && (
          <form
            className={styles.stack}
            onSubmit={(e) => {
              e.preventDefault()
              save()
            }}
          >
            <Bilingual label={t('registry.name')} required maxLength={120} fr={draft.title_fr} en={draft.title_en} onFr={(v) => set('title_fr', v)} onEn={(v) => set('title_en', v)} />
            <Bilingual label={t('registry.description')} multiline rows={3} maxLength={400} fr={draft.description_fr} en={draft.description_en} onFr={(v) => set('description_fr', v)} onEn={(v) => set('description_en', v)} />
            <SelectField
                look="box"
                label={t('registry.category')}
                value={draft.category_id ?? ''}
                options={[{ value: '', label: t('registry.noCategory') }, ...cats.map((c) => ({ value: c.id, label: c.name_fr }))]}
                onChange={(v) => set('category_id', v || null)}
              />
            <MediaField label={t('registry.photo')} folder="gifts" path={draft.photo_path} draft onChange={(u) => set('photo_path', u?.path ?? null)} />
            <Switch label={t('registry.visible')} checked={draft.available} onChange={(e) => set('available', e.target.checked)} />
            {error && (
              <p className={styles.error} role="alert">
                {error}
              </p>
            )}
            <DialogActions>
              <Button variant="ghost" onClick={() => setDraft(null)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" loading={giftActions.insert.isPending || giftActions.update.isPending}>
                {t('common.save')}
              </Button>
            </DialogActions>
          </form>
        )}
      </Dialog>
    </>
  )
}
