import { useMemo, useState } from 'react'
import { Button } from '../../components/Button'
import { Switch } from '../../components/Form'
import { IconButton } from '../../components/IconButton'
import { useToast } from '../../components/Toast'
import { useStudioT } from '../i18n/StudioLanguage'
import { useStudioConfirm } from '../i18n/useStudioConfirm'
import { studioErrorMessage, useGuestList, useRows, useSettings, useTableActions, useUpdateSettings, type Row } from '../queries'
import { Badge, Card, Empty, PageHead, QueryState } from '../ui'
import { formatStamp } from '../helpers'
import styles from '../studio.module.css'

type Wish = Row<'wishes'>
type Filter = 'pending' | 'approved' | 'hidden' | 'all'

const FILTERS: Filter[] = ['pending', 'approved', 'hidden', 'all']

export function GuestBookPage() {
  const { t } = useStudioT()
  const wishes = useRows('wishes', [['created_at', false]])
  const guests = useGuestList()
  const settings = useSettings().data
  const updateSettings = useUpdateSettings()
  const actions = useTableActions('wishes')
  const toast = useToast()
  const confirm = useStudioConfirm()
  const [chosen, setFilter] = useState<Filter | null>(null)

  const all = useMemo(() => wishes.data ?? [], [wishes.data])
  const names = useMemo(() => new Map((guests.data ?? []).map((g) => [g.id, g.display_name ?? g.name])), [guests.data])
  // Opens on what needs attention, otherwise on everything.
  const filter: Filter = chosen ?? (all.some((w) => w.status === 'pending') ? 'pending' : 'all')
  const list = filter === 'all' ? all : all.filter((w) => w.status === filter)
  const count = (f: Filter) => (f === 'all' ? all.length : all.filter((w) => w.status === f).length)

  const setStatus = (w: Wish, status: 'approved' | 'hidden' | 'pending') =>
    actions.update.mutate(
      { id: w.id, patch: { status } },
      {
        onSuccess: () => toast(t(status === 'approved' ? 'book.published' : status === 'hidden' ? 'book.hiddenToast' : 'book.backToPending')),
        onError: (e) => toast(studioErrorMessage(e), 'error'),
      },
    )

  const remove = async (w: Wish) => {
    if (!(await confirm({ title: t('book.deleteTitle'), message: t('book.deleteText'), confirmLabel: t('common.delete'), danger: true }))) return
    actions.remove.mutate(w.id, { onError: (e) => toast(studioErrorMessage(e), 'error') })
  }

  return (
    <>
      <PageHead title={t('book.title')} lede={t('book.lede')} />
      <Card>
        {settings && (
          <Switch
            label={t('book.autoPublish')}
            checked={settings.wishes_auto_publish}
            disabled={updateSettings.isPending}
            onChange={(e) =>
              updateSettings.mutate(
                { wishes_auto_publish: e.target.checked },
                { onError: (err) => toast(studioErrorMessage(err), 'error') },
              )
            }
          />
        )}
        <p className={styles.hint}>{t('book.hint')}</p>
      </Card>
      <Card>
        <div className={styles.filters} role="group" aria-label={t('responses.filter')} style={{ marginBottom: 16 }}>
          {FILTERS.map((f) => (
            <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>
              {t(`book.f.${f}`)} ({count(f)})
            </button>
          ))}
        </div>
        <QueryState error={wishes.error} loading={wishes.isLoading} />
        {wishes.data && list.length === 0 && <Empty>{t('book.empty')}</Empty>}
        <div className={styles.list}>
          {list.map((w) => (
            <div key={w.id} className={styles.item}>
              <div className={styles.itemMain}>
                <strong>{w.author_name}</strong>{' '}
                {w.status === 'approved' ? (
                  <Badge tone="ok">{t('book.badgePublished')}</Badge>
                ) : w.status === 'hidden' ? (
                  <Badge>{t('book.badgeHidden')}</Badge>
                ) : (
                  <Badge tone="warn">{t('book.badgePending')}</Badge>
                )}{' '}
                {w.source === 'rsvp' && <Badge tone="gold">{t('book.viaRsvp')}</Badge>}
                <span className={styles.sub}>
                  {formatStamp(w.created_at)}
                  {names.get(w.guest_id) && names.get(w.guest_id) !== w.author_name && ` · ${t('book.invitation', { name: names.get(w.guest_id) ?? '' })}`}
                </span>
                <p className={styles.message} style={{ marginTop: 8 }}>
                  {w.message}
                </p>
              </div>
              <div className={styles.actions}>
                {w.status !== 'approved' && (
                  <Button size="sm" onClick={() => setStatus(w, 'approved')}>
                    {t('book.publish')}
                  </Button>
                )}
                {w.status !== 'hidden' && (
                  <Button size="sm" variant="ghost" onClick={() => setStatus(w, 'hidden')}>
                    {t('book.hide')}
                  </Button>
                )}
                <IconButton icon="trash" size="sm" label={t('common.delete')} onClick={() => remove(w)} />
              </div>
            </div>
          ))}
        </div>
      </Card>
    </>
  )
}
