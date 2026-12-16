import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Button } from '../../components/Button'
import { Dialog, DialogActions } from '../../components/Dialog'
import { SelectField, TextField } from '../../components/Form'
import { PhoneField } from '../../components/PhoneField'
import { Icon } from '../../components/Icon'
import { IconButton } from '../../components/IconButton'
import { useToast } from '../../components/Toast'
import { copyText } from '../../lib/clipboard'
import { DEFAULT_COUNTRY } from '../../lib/countries'
import { formatPhone, joinPhone, splitPhone } from '../../lib/phone'
import { supabase } from '../../lib/supabase'
import { invitationUrl, inviteMessage, whatsappUrl } from '../../lib/whatsapp'
import { ImportPanel } from '../components/ImportPanel'
import { Pager } from '../components/Pager'
import { st, type StudioKey } from '../i18n'
import { useStudioConfirm } from '../i18n/useStudioConfirm'
import { useStudioT } from '../i18n/StudioLanguage'
import { formatStamp } from '../helpers'
import { paginate } from '../paging'
import { studioErrorMessage, useGuestList, useRows, useRpc, useSettings, useTableActions, type GuestListRow, type Row } from '../queries'
import { Badge, Card, Empty, PageHead, QueryState, Segmented } from '../ui'
import styles from '../studio.module.css'

const PAGE_SIZE = 10

/** Which invitations to list by their opening: all, opened, or not opened yet. */
type Opened = 'all' | 'opened' | 'unopened'
const OPENED: Opened[] = ['all', 'opened', 'unopened']

type Kind = 'individual' | 'couple'
type Lang = 'fr' | 'en'

type Draft = {
  id?: string
  kind: Kind
  name: string
  /** The country of each phone (ISO code) and the number without it. */
  phone_iso: string
  phone: string
  partner_name: string
  partner_iso: string
  partner_phone: string
  lang: Lang
  /** Reception table ('' = none). */
  table_id: string
}

const EMPTY: Draft = {
  kind: 'individual',
  name: '',
  phone_iso: DEFAULT_COUNTRY,
  phone: '',
  partner_name: '',
  partner_iso: DEFAULT_COUNTRY,
  partner_phone: '',
  lang: 'fr',
  table_id: '',
}

function status(g: GuestListRow) {
  if (g.attending === true) return <Badge tone="ok">{st('guests.status.present', { n: g.attendees ?? 0 })}</Badge>
  if (g.attending === false) return <Badge tone="bad">{st('guests.status.absent')}</Badge>
  if (g.first_opened_at) return <Badge tone="warn">{st('guests.status.opened')}</Badge>
  if (g.invite_sent_at) return <Badge>{st('guests.status.sent')}</Badge>
  return <Badge>{st('guests.status.notSent')}</Badge>
}

export function GuestsPage() {
  const { t, locale } = useStudioT()
  const guests = useGuestList()
  const phonePlaceholder = (iso: string) => (iso === DEFAULT_COUNTRY ? '6 77 12 34 56' : t('guests.phonePlaceholder'))
  const settings = useSettings().data
  const actions = useTableActions('guests')
  const markSent = useRpc((a: { id: string; partner: boolean }) =>
    supabase.rpc('mark_invite_sent', { p_guest_id: a.id, p_partner: a.partner }),
  )
  const regenerate = useRpc((a: { id: string }) => supabase.rpc('regenerate_token', { p_guest_id: a.id }))
  const restore = useRpc((a: { id: string }) => supabase.rpc('restore_guest', { p_guest_id: a.id }))
  const purge = useRpc((a: { id: string }) => supabase.rpc('purge_guest', { p_guest_id: a.id }))
  const tables = useRows('tables', [['sort'], ['name']])
  const toast = useToast()
  const confirm = useStudioConfirm()

  const [query, setQuery] = useState('')
  const [view, setView] = useState<'active' | 'removed'>('active')
  // ?f=unopened comes from the overview's "not opened yet" tile.
  const [params, setParams] = useSearchParams()
  const opened: Opened = OPENED.includes(params.get('f') as Opened) ? (params.get('f') as Opened) : 'all'
  const [page, setPage] = useState(1)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const all = useMemo(() => guests.data ?? [], [guests.data])
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return all.filter(
      (g) =>
        (view === 'active' ? !g.deleted_at : Boolean(g.deleted_at)) &&
        (opened === 'all' || (opened === 'opened') === Boolean(g.first_opened_at)) &&
        (!q ||
          (g.display_name ?? g.name).toLowerCase().includes(q) ||
          [g.phone, g.partner_phone].some((p) => (p ?? '').includes(q.replace(/\D/g, '') || '§'))),
    )
  }, [all, query, view, opened])
  const paged = paginate(filtered, page, PAGE_SIZE)
  const removedCount = all.filter((g) => g.deleted_at).length

  const link = (g: GuestListRow) => invitationUrl(window.location.origin, g.token)

  const shown = (g: GuestListRow) => g.display_name ?? g.name

  /** The same general message, in the invitation's language, to one recipient. */
  const sendWhatsapp = (g: GuestListRow, partner = false) => {
    if (!settings) return
    const template = g.lang === 'en' && settings.wa_template_en ? settings.wa_template_en : settings.wa_template_fr
    const message = inviteMessage(template, {
      guestName: shown(g),
      first: settings.first_name,
      second: settings.second_name,
      link: link(g),
    })
    window.open(whatsappUrl(partner ? g.partner_phone : g.phone, message), '_blank', 'noopener')
    if (partner ? !g.partner_invite_sent_at : !g.invite_sent_at) markSent.mutate({ id: g.id, partner })
  }

  const copyLink = async (g: GuestListRow) => {
    await copyText(link(g))
    toast(t('guests.linkCopied'))
  }

  const edit = (g: GuestListRow) => {
    setFormError(null)
    const main = splitPhone(g.phone)
    const partner = splitPhone(g.partner_phone)
    setDraft({
      id: g.id,
      kind: g.kind === 'couple' ? 'couple' : 'individual',
      name: g.name,
      phone_iso: main.iso,
      phone: main.national,
      partner_name: g.partner_name ?? '',
      partner_iso: partner.iso,
      partner_phone: partner.national,
      lang: g.lang === 'en' ? 'en' : 'fr',
      table_id: g.table_id ?? '',
    })
  }

  // Reception table: only tables with room for the whole invitation.
  const editing = draft?.id ? all.find((g) => g.id === draft.id) : undefined
  const tableBlocked: StudioKey | null = !editing
    ? null
    : editing.attending === false
      ? 'guests.tableDeclined'
      : editing.attending && !editing.attend_yaounde
        ? 'guests.tableNoYaounde'
        : editing.attending == null && editing.scope === 'traditional'
          ? 'guests.tableTraditional'
          : null
  // An accepted guest needs the seats they confirmed; otherwise the invitation's places.
  const seatsNeeded = editing?.attending ? (editing.attendees ?? 1) : draft?.kind === 'couple' ? 2 : 1
  // Free seats, held seats counted as taken, the guest being edited left out.
  const freeAt = (t: Row<'tables'>) =>
    t.capacity -
    t.held_seats -
    all.reduce((n, g) => n + (!g.deleted_at && g.table_id === t.id && g.id !== draft?.id ? (g.seats ?? 0) : 0), 0)
  const fitting = (tables.data ?? []).filter((t) => freeAt(t) >= seatsNeeded)
  const tableStale = Boolean(draft?.table_id) && !fitting.some((t) => t.id === draft?.table_id)
  const tableOptions = [
    { value: '', label: t('guests.tableNone') },
    ...fitting.map((tb) => ({ value: tb.id, label: t('guests.tableFree', { name: tb.name, n: freeAt(tb) }) })),
  ]

  const save = async () => {
    if (!draft) return
    const couple = draft.kind === 'couple'
    const name = draft.name.trim().replace(/\s+/g, ' ')
    if (!name) return setFormError(t('guests.nameRequired'))
    const partnerName = draft.partner_name.trim().replace(/\s+/g, ' ')
    if (couple && !partnerName) return setFormError(t('guests.partnerRequired'))
    const phone = joinPhone(draft.phone_iso, draft.phone)
    if (!phone.ok) return setFormError(t('guests.phoneInvalid', { phone: phone.input }))
    const partnerPhone = joinPhone(draft.partner_iso, couple ? draft.partner_phone : '')
    if (!partnerPhone.ok) return setFormError(t('guests.phoneInvalid', { phone: partnerPhone.input }))
    const row = {
      kind: draft.kind,
      name,
      phone: phone.phone,
      partner_name: couple ? partnerName : null,
      partner_phone: couple ? partnerPhone.phone : null,
      lang: draft.lang,
      // Places follow the kind (1 or 2, set by the database); a reviewed
      // older invitation leaves the "previously N places" list.
      legacy_places: null,
      // A declined or traditional-only guest keeps no table (the database clears it).
      ...(tableBlocked ? {} : { table_id: tableStale ? null : draft.table_id || null }),
    }
    setSaving(true)
    setFormError(null)
    try {
      if (draft.id) await actions.update.mutateAsync({ id: draft.id, patch: row })
      else await actions.insert.mutateAsync(row)
      toast(draft.id ? t('guests.updated') : t('guests.added'))
      setDraft(null)
    } catch (err) {
      setFormError(studioErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  // Older invitations that allowed more than one person (now 1 place).
  const legacy = all.filter((g) => !g.deleted_at && g.legacy_places)
  const keepSingle = (g: GuestListRow) =>
    actions.update.mutate(
      { id: g.id, patch: { legacy_places: null } },
      { onError: (e) => toast(studioErrorMessage(e), 'error') },
    )

  const remove = async (g: GuestListRow) => {
    const ok = await confirm({
      title: t('guests.removeTitle', { name: shown(g) }),
      message: t('guests.removeText'),
      confirmLabel: t('common.remove'),
      danger: true,
    })
    if (!ok) return
    try {
      await actions.update.mutateAsync({ id: g.id, patch: { deleted_at: new Date().toISOString(), table_id: null } })
      toast(t('guests.removed'))
    } catch (err) {
      toast(studioErrorMessage(err), 'error')
    }
  }

  const purgeGuest = async (g: GuestListRow) => {
    const ok = await confirm({
      title: t('guests.purgeTitle', { name: shown(g) }),
      message: t('guests.purgeText'),
      confirmLabel: t('guests.purge'),
      danger: true,
    })
    if (!ok) return
    try {
      await purge.mutateAsync({ id: g.id })
      toast(t('guests.purged'))
    } catch (err) {
      toast(studioErrorMessage(err), 'error')
    }
  }

  const newLink = async (g: GuestListRow) => {
    const ok = await confirm({
      title: t('guests.newLinkTitle'),
      message: t('guests.newLinkText', { name: shown(g) }),
      confirmLabel: t('guests.newLink'),
      danger: true,
    })
    if (!ok) return
    try {
      await regenerate.mutateAsync({ id: g.id })
      toast(t('guests.newLinkDone'))
    } catch (err) {
      toast(studioErrorMessage(err), 'error')
    }
  }

  return (
    <>
      <PageHead
        title={t('guests.title')}
        lede={t('guests.lede')}
        actions={
          <Button
            onClick={() => {
              setFormError(null)
              setDraft(EMPTY)
            }}
          >
            <Icon name="plus" /> {t('guests.add')}
          </Button>
        }
      />

      {legacy.length > 0 && (
        <Card title={t('guests.legacyTitle', { n: legacy.length })} lede={t('guests.legacyLede')}>
          <div className={styles.list}>
            {legacy.map((g) => (
              <div key={g.id} className={styles.item}>
                <div className={styles.itemMain}>
                  <strong>{shown(g)}</strong>
                  <span className={styles.sub}>{t('guests.legacyWas', { n: g.legacy_places ?? 0 })}</span>
                </div>
                <div className={styles.actions}>
                  <Button size="sm" variant="ghost" onClick={() => edit(g)}>
                    {t('guests.legacyEdit')}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => keepSingle(g)}>
                    {t('guests.legacyKeep')}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card>
        <div className={styles.toolbar}>
          <TextField
            look="box"
            label={t('common.search')}
            placeholder={t('guests.searchPlaceholder')}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setPage(1)
            }}
          />
          <div className={`${styles.filters} ${styles.shrink}`}>
            <button type="button" aria-pressed={view === 'active'} onClick={() => setView('active')}>
              {t('guests.viewList', { n: all.length - removedCount })}
            </button>
            <button type="button" aria-pressed={view === 'removed'} onClick={() => setView('removed')}>
              {t('guests.viewRemoved', { n: removedCount })}
            </button>
          </div>
          <div className={`${styles.filters} ${styles.shrink}`} role="group" aria-label={t('guests.openedFilter')}>
            {OPENED.map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={opened === f}
                onClick={() => {
                  setParams(f === 'all' ? {} : { f }, { replace: true })
                  setPage(1)
                }}
              >
                {t(`guests.opened.${f}`)}
              </button>
            ))}
          </div>
        </div>

        <QueryState error={guests.error} loading={guests.isLoading} />
        {guests.data && filtered.length === 0 && <Empty>{query ? t('guests.noMatch') : t('guests.empty')}</Empty>}
        {paged.items.length > 0 && (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>{t('guests.colInvitation')}</th>
                  <th className={styles.num}>{t('guests.colPlaces')}</th>
                  <th>{t('guests.colOccasions')}</th>
                  <th>{t('guests.colLang')}</th>
                  <th>{t('guests.colTable')}</th>
                  <th>{t('guests.colOpens')}</th>
                  <th>{t('guests.colStatus')}</th>
                  <th>
                    <span className="sr-only">{t('guests.colActions')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {paged.items.map((g) => {
                  const couple = g.kind === 'couple'
                  return (
                    <tr key={g.id}>
                      <td>
                        <strong>{shown(g)}</strong>
                        <span className={styles.sub}>
                          {couple ? `${t('guests.couple')} · ` : ''}
                          {[g.phone, couple ? g.partner_phone : null]
                            .map((p) => (p ? formatPhone(p) : null))
                            .filter(Boolean)
                            .join(' · ') || t('guests.noPhone')}
                          {g.scope !== 'all' && ` · ${t(g.scope === 'traditional' ? 'guests.legacyScope.traditional' : 'guests.legacyScope.yaounde')}`}
                        </span>
                      </td>
                      <td className={styles.num}>{g.max_attendees}</td>
                      <td>
                        {g.attending && (g.attend_traditional || g.attend_yaounde) ? (
                          <span className={styles.row} style={{ gap: 4 }}>
                            {g.attend_traditional && <Badge tone="gold">{t('guests.trad')}</Badge>}
                            {g.attend_yaounde && <Badge tone="gold">{t('guests.yao')}</Badge>}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>{(g.lang ?? 'fr').toUpperCase()}</td>
                      <td>{g.table_name ?? '—'}</td>
                      <td title={g.first_opened_at ? t('guests.firstOpen', { date: formatStamp(g.first_opened_at) }) : undefined}>
                        {g.last_opened_at ? (
                          <>
                            {formatStamp(g.last_opened_at)}
                            <span className={styles.sub}>{g.open_count === 1 ? t('guests.openOnce') : t('guests.openCount', { n: g.open_count ?? 0 })}</span>
                          </>
                        ) : (
                          <span className={styles.sub}>{t('guests.notOpened')}</span>
                        )}
                      </td>
                      <td>{status(g)}</td>
                      <td>
                        {view === 'active' ? (
                          <div className={styles.actions}>
                            <span className={styles.sendPair}>
                              <IconButton
                                icon="whatsapp"
                                size="sm"
                                label={t(g.invite_sent_at ? 'guests.sentTo' : 'guests.sendTo', { name: g.name })}
                                onClick={() => sendWhatsapp(g)}
                              />
                              {couple && (
                                <IconButton
                                  icon="whatsapp"
                                  size="sm"
                                  label={t(g.partner_invite_sent_at ? 'guests.sentTo' : 'guests.sendTo', { name: g.partner_name ?? '' })}
                                  onClick={() => sendWhatsapp(g, true)}
                                />
                              )}
                            </span>
                            <IconButton icon="copy" size="sm" label={t('guests.copyLink', { name: shown(g) })} onClick={() => copyLink(g)} />
                            <IconButton
                              icon="external"
                              size="sm"
                              label={t('guests.viewInvitation', { name: shown(g) })}
                              onClick={() => window.open(`${link(g)}?preview=1`, '_blank', 'noopener')}
                            />
                            <IconButton icon="edit" size="sm" label={t('guests.edit', { name: shown(g) })} onClick={() => edit(g)} />
                            <IconButton icon="refresh" size="sm" label={t('guests.newLinkFor', { name: shown(g) })} onClick={() => newLink(g)} />
                            <IconButton icon="trash" size="sm" label={t('guests.removeName', { name: shown(g) })} onClick={() => remove(g)} />
                          </div>
                        ) : (
                          <div className={styles.actions}>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                restore.mutate(
                                  { id: g.id },
                                  {
                                    onSuccess: () => toast(t('guests.restored')),
                                    onError: (e) => toast(studioErrorMessage(e), 'error'),
                                  },
                                )
                              }
                            >
                              {t('common.restore')}
                            </Button>
                            <IconButton icon="trash" size="sm" label={t('guests.purgeName', { name: shown(g) })} onClick={() => purgeGuest(g)} />
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pager
          page={paged.page}
          pageCount={paged.pageCount}
          onPage={setPage}
          label={t('guests.pagerLabel', { from: paged.from, to: paged.to, total: paged.total })}
        />
      </Card>

      {guests.data && <ImportPanel guests={guests.data} />}

      <Dialog
        open={Boolean(draft)}
        title={draft?.id ? t('guests.formEdit') : t('guests.formNew')}
        onClose={() => setDraft(null)}
        locked={saving}
        closeLabel={t('common.close')}
      >
        {draft && (
          <form
            className={styles.stack}
            onSubmit={(e) => {
              e.preventDefault()
              save()
            }}
          >
            <Segmented<Kind>
              label={t('guests.kind')}
              value={draft.kind}
              options={[
                { value: 'individual', label: t('guests.kindIndividual') },
                { value: 'couple', label: t('guests.kindCouple') },
              ]}
              onChange={(kind) => setDraft({ ...draft, kind })}
              hint={draft.kind === 'couple' ? t('guests.coupleHint') : undefined}
            />

            {draft.kind === 'individual' ? (
              <>
                <TextField
                  look="box"
                  label={t('guests.name')}
                  hint={t('guests.nameHint')}
                  value={draft.name}
                  maxLength={120}
                  required
                  autoFocus
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                />
                <PhoneField
                  label={t('guests.phone')}
                  countryLabel={t('guests.country')}
                  locale={locale}
                  iso={draft.phone_iso}
                  value={draft.phone}
                  placeholder={phonePlaceholder(draft.phone_iso)}
                  onIso={(phone_iso) => setDraft({ ...draft, phone_iso })}
                  onValue={(phone) => setDraft({ ...draft, phone })}
                />
              </>
            ) : (
              ([1, 2] as const).map((n) => (
                <fieldset key={n} className={styles.person}>
                  <legend className={styles.personTitle}>{t(n === 1 ? 'guests.person1' : 'guests.person2')}</legend>
                  <div className={styles.formGrid}>
                    <TextField
                      look="box"
                      label={t('guests.nameCouple')}
                      value={n === 1 ? draft.name : draft.partner_name}
                      maxLength={120}
                      required
                      autoFocus={n === 1}
                      onChange={(e) => setDraft(n === 1 ? { ...draft, name: e.target.value } : { ...draft, partner_name: e.target.value })}
                    />
                    <PhoneField
                      label={t('guests.phone')}
                      countryLabel={t('guests.country')}
                      locale={locale}
                      iso={n === 1 ? draft.phone_iso : draft.partner_iso}
                      value={n === 1 ? draft.phone : draft.partner_phone}
                      placeholder={phonePlaceholder(n === 1 ? draft.phone_iso : draft.partner_iso)}
                      onIso={(iso) => setDraft(n === 1 ? { ...draft, phone_iso: iso } : { ...draft, partner_iso: iso })}
                      onValue={(v) => setDraft(n === 1 ? { ...draft, phone: v } : { ...draft, partner_phone: v })}
                    />
                  </div>
                </fieldset>
              ))
            )}

            <Segmented<Lang>
              label={t('guests.lang')}
              hint={t('guests.langHint')}
              value={draft.lang}
              options={[
                { value: 'fr', label: t('common.french') },
                { value: 'en', label: t('common.english') },
              ]}
              onChange={(lang) => setDraft({ ...draft, lang })}
            />

            <SelectField
              look="box"
              label={t('guests.table')}
              value={tableBlocked || tableStale ? '' : draft.table_id}
              options={tableOptions}
              disabled={Boolean(tableBlocked)}
              hint={tableBlocked ? t(tableBlocked) : tableStale ? t('guests.tableNoLongerFits') : t('guests.tableHint')}
              onChange={(table_id) => setDraft({ ...draft, table_id })}
            />

            {formError && (
              <p className={styles.error} role="alert">
                {formError}
              </p>
            )}
            <DialogActions>
              <Button variant="ghost" onClick={() => setDraft(null)} disabled={saving}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" loading={saving}>
                {t('common.save')}
              </Button>
            </DialogActions>
          </form>
        )}
      </Dialog>
    </>
  )
}
