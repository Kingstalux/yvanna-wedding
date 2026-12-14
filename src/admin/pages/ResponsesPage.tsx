import { useMemo, useState } from 'react'
import { TextField } from '../../components/Form'
import { formatPhone } from '../../lib/phone'
import { formatDate } from '../../lib/time'
import { Pager } from '../components/Pager'
import { useStudioT } from '../i18n/StudioLanguage'
import { paginate } from '../paging'
import { useGuestList, useSettings, type GuestListRow } from '../queries'
import { Badge, Card, Empty, PageHead, QueryState } from '../ui'
import { formatStamp } from '../helpers'
import styles from '../studio.module.css'

type Filter = 'all' | 'yes' | 'no' | 'none'
type Occasion = 'any' | 'traditional' | 'yaounde'

const FILTERS: Filter[] = ['all', 'yes', 'no', 'none']
const OCCASIONS: Occasion[] = ['any', 'traditional', 'yaounde']

/** People of an accepted invitation coming to one ceremony. */
const peopleAt = (g: GuestListRow, o: 'traditional' | 'yaounde') =>
  g.attending && (o === 'traditional' ? g.attend_traditional : g.attend_yaounde) ? (g.attendees ?? 0) : 0

export function ResponsesPage() {
  const { t, lang } = useStudioT()
  const guests = useGuestList()
  const settings = useSettings().data
  const [filter, setFilter] = useState<Filter>('all')
  const [occasion, setOccasion] = useState<Occasion>('any')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)

  const active = useMemo(() => (guests.data ?? []).filter((g) => !g.deleted_at), [guests.data])
  const counts: Record<Filter, number> = {
    all: active.length,
    yes: active.filter((g) => g.attending === true).length,
    no: active.filter((g) => g.attending === false).length,
    none: active.filter((g) => g.attending == null).length,
  }
  const people = active.reduce((n, g) => n + (g.attending ? (g.attendees ?? 0) : 0), 0)
  const trad = active.reduce((n, g) => n + peopleAt(g, 'traditional'), 0)
  const yao = active.reduce((n, g) => n + peopleAt(g, 'yaounde'), 0)

  const list = useMemo(() => {
    const q = query.trim().toLowerCase()
    return active
      .filter((g) =>
        filter === 'yes' ? g.attending === true : filter === 'no' ? g.attending === false : filter === 'none' ? g.attending == null : true,
      )
      .filter((g) =>
        occasion === 'traditional' ? g.attending && g.attend_traditional : occasion === 'yaounde' ? g.attending && g.attend_yaounde : true,
      )
      .filter(
        (g) =>
          !q ||
          (g.display_name ?? g.name).toLowerCase().includes(q) ||
          g.token.toLowerCase().includes(q),
      )
      .sort((a, b) => (b.responded_at ?? '').localeCompare(a.responded_at ?? '') || a.name.localeCompare(b.name))
  }, [active, filter, occasion, query])
  const paged = paginate(list, page, 30)

  const msgStatus = (s: string | null) =>
    s === 'approved' ? t('responses.msgApproved') : s === 'hidden' ? t('responses.msgHidden') : t('responses.msgPending')

  return (
    <>
      <PageHead
        title={t('responses.title')}
        lede={
          <>
            {t('responses.lede', { n: counts.yes, people })}
            <br />
            {t('responses.ledeOccasions', { trad, yao })}
            {settings?.rsvp_deadline && <> · {t('responses.deadline', { date: formatDate(settings.rsvp_deadline, lang) })}</>}
            {settings?.close_replies && <> · {t('responses.closed')}</>}
          </>
        }
      />
      <Card>
        <div className={styles.toolbar}>
          <div className={`${styles.filters} ${styles.shrink}`} role="group" aria-label={t('responses.filter')}>
            {FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={filter === f}
                onClick={() => {
                  setFilter(f)
                  setPage(1)
                }}
              >
                {t(`responses.f.${f}`)} ({counts[f]})
              </button>
            ))}
          </div>
          <TextField
            look="box"
            label={t('common.search')}
            placeholder={t('responses.searchPlaceholder')}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setPage(1)
            }}
          />
        </div>
        <div className={styles.filters} role="group" aria-label={t('responses.filterOccasion')} style={{ marginBottom: 16 }}>
          {OCCASIONS.map((o) => (
            <button
              key={o}
              type="button"
              aria-pressed={occasion === o}
              onClick={() => {
                setOccasion(o)
                setPage(1)
              }}
            >
              {t(`responses.o.${o}`)}
            </button>
          ))}
        </div>
        <QueryState error={guests.error} loading={guests.isLoading} />
        {guests.data && list.length === 0 && <Empty>{t('responses.empty')}</Empty>}
        {paged.items.length > 0 && (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>{t('responses.colInvitation')}</th>
                  <th>{t('responses.colReply')}</th>
                  <th>{t('responses.colOccasions')}</th>
                  <th className={styles.num}>{t('responses.colPeople')}</th>
                  <th>{t('responses.colMessage')}</th>
                  <th>{t('responses.colDate')}</th>
                  <th>{t('responses.colOpens')}</th>
                </tr>
              </thead>
              <tbody>
                {paged.items.map((g) => (
                  <tr key={g.id}>
                    <td>
                      <strong>{g.display_name ?? g.name}</strong>
                      <span className={styles.sub}>
                        {[g.phone, g.partner_phone].filter(Boolean).map((p) => formatPhone(p)).join(' · ')}
                      </span>
                      <span className={`${styles.sub} ${styles.mono}`}>{g.token}</span>
                    </td>
                    <td>
                      {g.attending === true ? (
                        <Badge tone="ok">{t('responses.present')}</Badge>
                      ) : g.attending === false ? (
                        <Badge tone="bad">{t('responses.absent')}</Badge>
                      ) : (
                        <Badge>{t('responses.waiting')}</Badge>
                      )}
                    </td>
                    <td>
                      {g.attending ? (
                        <>
                          {g.attend_traditional && <Badge tone="gold">{t('responses.trad')}</Badge>}{' '}
                          {g.attend_yaounde && <Badge tone="gold">{t('responses.yao')}</Badge>}
                        </>
                      ) : (
                        t('common.dash')
                      )}
                    </td>
                    <td className={styles.num}>
                      {g.attending ? `${g.attendees} / ${g.max_attendees}` : `— / ${g.max_attendees}`}
                      {g.attending && g.kind === 'couple' && g.partner_name && (
                        <>
                          <span className={styles.sub}>
                            {t(g.main_present ? 'responses.comes' : 'responses.notComing', { name: g.name })}
                          </span>
                          <span className={styles.sub}>
                            {t(g.partner_present ? 'responses.comes' : 'responses.notComing', { name: g.partner_name })}
                          </span>
                        </>
                      )}
                    </td>
                    <td>
                      {g.rsvp_message ? (
                        <>
                          <span className={styles.message}>{g.rsvp_message}</span>
                          <span className={styles.sub}>{msgStatus(g.rsvp_message_status)}</span>
                        </>
                      ) : (
                        t('common.dash')
                      )}
                    </td>
                    <td>{formatStamp(g.responded_at)}</td>
                    <td>
                      {g.open_count}
                      {g.last_opened_at && <span className={styles.sub}>{formatStamp(g.last_opened_at)}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pager
          page={paged.page}
          pageCount={paged.pageCount}
          onPage={setPage}
          label={t('responses.range', { from: paged.from, to: paged.to, total: paged.total })}
        />
      </Card>
    </>
  )
}
