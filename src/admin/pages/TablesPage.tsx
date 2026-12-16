import { useMemo, useState } from 'react'
import { Button } from '../../components/Button'
import { Dialog, DialogActions } from '../../components/Dialog'
import { Select } from '../../components/Select'
import { TextField } from '../../components/Form'
import { Icon } from '../../components/Icon'
import { IconButton } from '../../components/IconButton'
import { useToast } from '../../components/Toast'
import { cx } from '../../lib/cx'
import { supabase } from '../../lib/supabase'
import { useStudioT } from '../i18n/StudioLanguage'
import { useStudioConfirm } from '../i18n/useStudioConfirm'
import {
  studioErrorMessage,
  useGuestList,
  useRows,
  useRpc,
  useTableActions,
  type GuestListRow,
  type Row,
} from '../queries'
import { Badge, Card, Empty, PageHead, QueryState } from '../ui'
import { moveSort } from '../helpers'
import { Pager } from '../components/Pager'
import { paginate } from '../paging'
import styles from '../studio.module.css'

type Draft = { id?: string; name: string; capacity: number; held: number; heldNote: string }

const TABLES_PER_PAGE = 4
const WAITING_PER_PAGE = 5

/** Needs a reception table: accepted and coming to Yaoundé (only the reception has tables). */
const needsTable = (g: GuestListRow) => g.attending === true && Boolean(g.attend_yaounde)

const nameOf = (g: GuestListRow) => g.display_name ?? g.name

export function TablesPage() {
  const { t: tr } = useStudioT()
  const tables = useRows('tables', [['sort'], ['name']])
  const guests = useGuestList()
  const actions = useTableActions('tables')
  const assign = useRpc((a: { guest: string; table: string | null }) =>
    // The generated type says string, but the function accepts null (= unseat).
    supabase.rpc('assign_table', { p_guest_id: a.guest, p_table_id: a.table as string }),
  )
  const autoSeat = useRpc(() => supabase.rpc('seat_waiting'))
  const toast = useToast()
  const confirm = useStudioConfirm()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [tablePage, setTablePage] = useState(1)
  const [waitPage, setWaitPage] = useState(1)
  const [formError, setFormError] = useState<string | null>(null)
  const [open, setOpen] = useState<string | null>(null)

  const active = useMemo(() => (guests.data ?? []).filter((g) => !g.deleted_at), [guests.data])
  const byTable = useMemo(() => {
    const map = new Map<string, GuestListRow[]>()
    for (const g of active) if (g.table_id) map.set(g.table_id, [...(map.get(g.table_id) ?? []), g])
    return map
  }, [active])
  const waiting = active.filter((g) => !g.table_id && needsTable(g))
  const list = tables.data ?? []
  const seatedSeats = (t: Row<'tables'>) => (byTable.get(t.id) ?? []).reduce((n, g) => n + (g.seats ?? 0), 0)
  // Held seats count as taken, as in the database.
  const used = (t: Row<'tables'>) => seatedSeats(t) + t.held_seats
  const pagedTables = paginate(list, tablePage, TABLES_PER_PAGE)
  const pagedWaiting = paginate(waiting, waitPage, WAITING_PER_PAGE)
  const totalSeats = list.reduce((n, t) => n + t.capacity, 0)

  const tableOptions = [{ value: '', label: tr('tables.choose') }, ...list.map((t) => ({ value: t.id, label: `${t.name} (${used(t)}/${t.capacity})` }))]

  const doAssign = async (guest: GuestListRow, table: string | null) => {
    try {
      await assign.mutateAsync({ guest: guest.id, table })
      toast(tr(table ? 'tables.seatedToast' : 'tables.unseatedToast', { name: nameOf(guest) }))
    } catch (err) {
      toast(studioErrorMessage(err), 'error')
    }
  }

  const save = async () => {
    if (!draft) return
    const name = draft.name.trim()
    if (!name) return setFormError(tr('tables.nameRequired'))
    try {
      if (draft.held > draft.capacity) return setFormError(tr('tables.heldTooMany'))
      const patch = { name, capacity: draft.capacity, held_seats: draft.held, held_note: draft.heldNote.trim() }
      if (draft.id) await actions.update.mutateAsync({ id: draft.id, patch })
      else
        await actions.insert.mutateAsync({
          ...patch,
          sort: Math.max(0, ...list.map((t) => t.sort)) + 1,
        })
      toast(tr('tables.saved'))
      setDraft(null)
    } catch (err) {
      setFormError(studioErrorMessage(err))
    }
  }

  const remove = async (t: Row<'tables'>) => {
    const seated = byTable.get(t.id)?.length ?? 0
    const ok = await confirm({
      title: tr('tables.deleteTitle', { name: t.name }),
      message: seated ? tr('tables.deleteText', { n: seated }) : undefined,
      confirmLabel: tr('common.delete'),
      danger: true,
    })
    if (!ok) return
    actions.remove.mutate(t.id, { onError: (e) => toast(studioErrorMessage(e), 'error') })
  }

  const move = async (index: number, dir: -1 | 1) => {
    try {
      for (const p of moveSort(list, index, dir)) await actions.update.mutateAsync(p)
    } catch (err) {
      toast(studioErrorMessage(err), 'error')
    }
  }

  return (
    <>
      <PageHead
        title={tr('tables.title')}
        lede={tr('tables.lede', { n: list.length, seats: totalSeats })}
        actions={
          <>
            <Button
              variant="ghost"
              loading={autoSeat.isPending}
              disabled={waiting.length === 0}
              onClick={() =>
                autoSeat.mutate(
                  {},
                  {
                    onSuccess: (n) => toast(tr('tables.autoSeated', { n: n as number })),
                    onError: (e) => toast(studioErrorMessage(e), 'error'),
                  },
                )
              }
            >
              {tr('tables.autoSeat')}
            </Button>
            <Button
              onClick={() => {
                setFormError(null)
                setDraft({ name: '', capacity: 10, held: 0, heldNote: '' })
              }}
            >
              <Icon name="plus" /> {tr('tables.new')}
            </Button>
          </>
        }
      />

      <Card
        title={tr('tables.waiting', { n: waiting.length })}
        lede={tr('tables.waitingLede')}
      >
        {waiting.length === 0 ? (
          <Empty>{tr('tables.allSeated')}</Empty>
        ) : (
          <div className={styles.list}>
            {pagedWaiting.items.map((g) => (
              <div key={g.id} className={styles.item}>
                <div className={styles.itemMain}>
                  <strong>{nameOf(g)}</strong>{' '}
                  <Badge tone="ok">{tr('tables.people', { n: g.attendees ?? 0 })}</Badge>
                </div>
                <div style={{ minWidth: 240 }}>
                  <Select
                    look="box"
                    value=""
                    aria-label={tr('tables.tableFor', { name: nameOf(g) })}
                    options={tableOptions}
                    onChange={(v) => v && doAssign(g, v)}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
        <Pager
          page={pagedWaiting.page}
          pageCount={pagedWaiting.pageCount}
          onPage={setWaitPage}
          label={tr('tables.range', { from: pagedWaiting.from, to: pagedWaiting.to, total: pagedWaiting.total })}
        />
      </Card>

      <Card title={tr('tables.list')}>
        <QueryState error={tables.error || guests.error} loading={tables.isLoading || guests.isLoading} />
        <div className={styles.list}>
          {pagedTables.items.map((t, j) => {
            const i = (pagedTables.page - 1) * TABLES_PER_PAGE + j
            const seated = byTable.get(t.id) ?? []
            const n = used(t)
            const seatedN = seatedSeats(t)
            const isOpen = open === t.id
            return (
              <div key={t.id} className={styles.item}>
                <div className={styles.itemMain}>
                  <button
                    type="button"
                    className="link"
                    aria-expanded={isOpen}
                    onClick={() => setOpen(isOpen ? null : t.id)}
                    style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', font: 'inherit' }}
                  >
                    <strong>{t.name}</strong>
                  </button>{' '}
                  <span className={styles.sub}>
                    {tr('tables.usage', { n, capacity: t.capacity, count: seated.length })}
                    {t.held_seats > 0 &&
                      ` · ${tr('tables.heldShort', { n: t.held_seats })}${t.held_note ? ` (${t.held_note})` : ''}`}
                  </span>
                  <div className={cx(styles.bar, n >= t.capacity && styles.barFull)} style={{ marginTop: 6, maxWidth: 320 }}>
                    <i style={{ width: `${Math.min(100, (seatedN / t.capacity) * 100)}%` }} />
                    {t.held_seats > 0 && (
                      <b className={styles.barHeld} style={{ width: `${Math.min(100, (t.held_seats / t.capacity) * 100)}%` }} />
                    )}
                  </div>
                  {isOpen && (
                    <ul style={{ margin: '12px 0 0', padding: 0, listStyle: 'none' }}>
                      {seated.length === 0 && <li className={styles.sub}>{tr('tables.nobody')}</li>}
                      {seated.map((g) => (
                        <li key={g.id} className={styles.row} style={{ justifyContent: 'space-between', padding: '4px 0' }}>
                          <span>
                            {nameOf(g)}{' '}
                            <span className={styles.sub} style={{ display: 'inline' }}>
                              · {tr('tables.seats', { n: g.seats ?? 0 })}
                            </span>
                            {g.attending == null && (
                              <>
                                {' '}
                                <Badge tone="warn">{tr('tables.awaiting')}</Badge>
                              </>
                            )}
                          </span>
                          <span className={styles.row} style={{ gap: 6 }}>
                            <Select
                              look="box"
                              value={t.id}
                              aria-label={tr('tables.move', { name: nameOf(g) })}
                              options={tableOptions.slice(1)}
                              onChange={(v) => v !== t.id && doAssign(g, v)}
                            />
                            <IconButton icon="close" size="sm" label={tr('tables.unseat', { name: nameOf(g) })} onClick={() => doAssign(g, null)} />
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className={styles.actions}>
                  <IconButton icon="arrowUp" size="sm" label={tr('common.moveUp')} disabled={i === 0} onClick={() => move(i, -1)} />
                  <IconButton icon="arrowDown" size="sm" label={tr('common.moveDown')} disabled={i === list.length - 1} onClick={() => move(i, 1)} />
                  <IconButton
                    icon="edit"
                    size="sm"
                    label={tr('tables.edit', { name: t.name })}
                    onClick={() => {
                      setFormError(null)
                      setDraft({ id: t.id, name: t.name, capacity: t.capacity, held: t.held_seats, heldNote: t.held_note })
                    }}
                  />
                  <IconButton icon="trash" size="sm" label={tr('tables.delete', { name: t.name })} onClick={() => remove(t)} />
                </div>
              </div>
            )
          })}
        </div>
        <Pager
          page={pagedTables.page}
          pageCount={pagedTables.pageCount}
          onPage={(p) => {
            setTablePage(p)
            setOpen(null)
          }}
          label={tr('tables.range', { from: pagedTables.from, to: pagedTables.to, total: pagedTables.total })}
        />
      </Card>

      <Dialog open={Boolean(draft)} title={tr(draft?.id ? 'tables.editTitle' : 'tables.newTitle')} onClose={() => setDraft(null)}>
        {draft && (
          <form
            className={styles.stack}
            onSubmit={(e) => {
              e.preventDefault()
              save()
            }}
          >
            <TextField
              look="box"
              label={tr('tables.name')}
              hint={tr('tables.nameHint')}
              value={draft.name}
              maxLength={60}
              required
              autoFocus
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
            <TextField
              look="box"
              label={tr('tables.capacity')}
              type="number"
              min={1}
              max={60}
              value={draft.capacity}
              onChange={(e) => setDraft({ ...draft, capacity: Math.min(60, Math.max(1, Number(e.target.value) || 1)) })}
            />
            <div className={styles.formGrid}>
              <TextField
                look="box"
                label={tr('tables.held')}
                hint={tr('tables.heldHint')}
                type="number"
                min={0}
                max={draft.capacity}
                value={draft.held}
                onChange={(e) => setDraft({ ...draft, held: Math.min(60, Math.max(0, Number(e.target.value) || 0)) })}
              />
              <TextField
                look="box"
                label={tr('tables.heldNote')}
                hint={tr('tables.heldNoteHint')}
                maxLength={120}
                value={draft.heldNote}
                onChange={(e) => setDraft({ ...draft, heldNote: e.target.value })}
              />
            </div>
            {formError && (
              <p className={styles.error} role="alert">
                {formError}
              </p>
            )}
            <DialogActions>
              <Button variant="ghost" onClick={() => setDraft(null)}>
                {tr('common.cancel')}
              </Button>
              <Button type="submit" loading={actions.insert.isPending || actions.update.isPending}>
                {tr('common.save')}
              </Button>
            </DialogActions>
          </form>
        )}
      </Dialog>
    </>
  )
}
