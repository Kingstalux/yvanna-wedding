import { Link } from 'react-router'
import { ButtonLink } from '../../components/Button'
import { formatFcfa } from '../../lib/rapa'
import { useStudioT } from '../i18n/StudioLanguage'
import { usePreviewLink, useSettings, useStats } from '../queries'
import { Card, PageHead, QueryState } from '../ui'
import styles from '../studio.module.css'

export function OverviewPage() {
  const { t } = useStudioT()
  const stats = useStats()
  const settings = useSettings().data
  const preview = usePreviewLink().data
  const s = stats.data

  const tile = (value: number | string, label: string, note?: string, gold?: boolean) => (
    <div className={gold ? `${styles.tile} ${styles.tileGold}` : styles.tile}>
      <strong>{value}</strong>
      <span>{label}</span>
      {note && <small>{note}</small>}
    </div>
  )

  return (
    <>
      <PageHead
        title={t('overview.title')}
        lede={settings ? t('overview.lede', { first: settings.first_name, second: settings.second_name }) : undefined}
        actions={
          preview && (
            <ButtonLink href={preview} target="_blank" rel="noreferrer" variant="ghost">
              {t('overview.preview')}
            </ButtonLink>
          )
        }
      />
      <QueryState error={stats.error} loading={stats.isLoading} />
      {s && (
        <>
          <Card title={t('overview.invitations')}>
            <div className={styles.tiles}>
              {tile(s.invitations, t('overview.invitations'), t('overview.maxPeople', { n: s.invited_people, couples: s.couples }))}
              {tile(s.sent, t('overview.sent'))}
              {tile(s.opened, t('overview.opened'))}
              <Link className={`${styles.tile} ${styles.tileLink}`} to="/admin/invites?f=unopened">
                <strong>{s.invitations - s.opened}</strong>
                <span>{t('overview.unopened')}</span>
                <small>{t('overview.unopenedNote')} →</small>
              </Link>
              {tile(s.accepted, t('overview.accepted'), t('overview.confirmedPeople', { n: s.confirmed_people }), true)}
              {tile(s.declined, t('overview.declined'))}
              {tile(s.pending, t('overview.pending'))}
            </div>
          </Card>
          <Card title={t('overview.occasions')}>
            <div className={styles.tiles}>
              {tile(s.people_traditional, t('overview.traditional'), t('overview.peopleExpected'))}
              {tile(s.people_yaounde, t('overview.yaounde'), t('overview.peopleExpected'))}
            </div>
          </Card>
          <Card title={t('overview.seating')}>
            <div className={styles.tiles}>
              {tile(s.seated_invitations, t('overview.seated'))}
              {tile(`${s.tables_used} / ${s.tables}`, t('overview.tablesUsed'))}
            </div>
          </Card>
          <Card title={t('overview.rapa')}>
            <div className={styles.tiles}>
              {tile(s.rapa_orders, t('overview.orders'), t('overview.unitsAsked', { n: s.rapa_units }))}
              {tile(s.rapa_orders_pending, t('overview.toVerify'), undefined, s.rapa_orders_pending > 0)}
              {tile(s.rapa_orders_verified, t('overview.verified'), t('overview.units', { n: s.rapa_units_verified }))}
              {tile(formatFcfa(s.rapa_amount_verified), t('overview.amountVerified'))}
            </div>
          </Card>
          <Card title={t('overview.giftsBook')}>
            <div className={styles.tiles}>
              {tile(`${s.gifts_reserved} / ${s.gifts}`, t('overview.giftsReserved'), t('overview.reservations', { n: s.gift_reservations }))}
              {tile(
                s.donations,
                t('overview.donations'),
                s.donations_unreceived > 0 ? t('overview.donationsUnreceived', { n: s.donations_unreceived }) : undefined,
                s.donations_unreceived > 0,
              )}
              {tile(s.wishes_pending, t('overview.wishesPending'), undefined, s.wishes_pending > 0)}
            </div>
          </Card>
        </>
      )}
    </>
  )
}
