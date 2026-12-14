import { NavLink, Outlet } from 'react-router'
import { Icon, type IconName } from '../components/Icon'
import { useAuth } from './AuthProvider'
import type { StudioKey } from './i18n'
import { StudioLangSwitch } from './i18n/StudioLangSwitch'
import { useStudioT } from './i18n/StudioLanguage'
import { useSettings, useStats } from './queries'
import styles from './AdminLayout.module.css'

type Link = [to: string, label: StudioKey, icon: IconName, badge?: 'wishes' | 'rapa' | 'gifts']

const groups: Array<[title: StudioKey, links: Link[]]> = [
  [
    'nav.groupGuests',
    [
      ['/admin', 'nav.overview', 'home'],
      ['/admin/invites', 'nav.guests', 'users'],
      ['/admin/reponses', 'nav.responses', 'check'],
      ['/admin/tables', 'nav.tables', 'table'],
    ],
  ],
  [
    'nav.groupContent',
    [
      ['/admin/programme', 'nav.programme', 'calendar'],
      ['/admin/histoire', 'nav.story', 'book'],
      ['/admin/photos', 'nav.photos', 'image'],
      ['/admin/textes', 'nav.texts', 'text'],
      ['/admin/musique', 'nav.music', 'music'],
    ],
  ],
  [
    'nav.groupParticipation',
    [
      ['/admin/rapa', 'nav.rapa', 'shirt', 'rapa'],
      ['/admin/cadeaux', 'nav.gifts', 'gift', 'gifts'],
      ['/admin/livre-dor', 'nav.wishes', 'message', 'wishes'],
    ],
  ],
  ['nav.groupSite', [['/admin/reglages', 'nav.settings', 'settings']]],
]

/** The studio frame: sidebar on the left (on top on phones), page on the right. */
export function AdminLayout() {
  const { auth, signOut } = useAuth()
  const { t } = useStudioT()
  const email = auth.status === 'admin' ? auth.email : ''
  const settings = useSettings().data
  const stats = useStats().data
  const badges = {
    wishes: stats?.wishes_pending ?? 0,
    rapa: stats?.rapa_orders_pending ?? 0,
    gifts: stats?.donations_unreceived ?? 0,
  }

  return (
    <div className={styles.shell}>
      <aside className={styles.sidebar}>
        <div className={styles.brandRow}>
          <NavLink to="/admin" end className={styles.brand}>
            <span className={styles.mono}>
              {settings?.first_name?.[0] ?? 'M'}
              <em>&amp;</em>
              {settings?.second_name?.[0] ?? 'Y'}
            </span>
            <small>{t('common.studio')}</small>
          </NavLink>
          <StudioLangSwitch />
        </div>

        <nav className={styles.nav} aria-label={t('nav.label')}>
          {groups.map(([title, links]) => (
            <div key={title} className={styles.group}>
              <p className={styles.groupTitle}>{t(title)}</p>
              {links.map(([to, label, icon, badge]) => (
                // `end` so "/admin" isn't marked active on "/admin/tables"
                <NavLink key={to} to={to} end={to === '/admin'}>
                  <Icon name={icon} size={17} />
                  <span>{t(label)}</span>
                  {badge && badges[badge] > 0 && (
                    <b className={styles.badge} aria-label={t('common.pendingCount', { n: badges[badge] })}>
                      {badges[badge]}
                    </b>
                  )}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className={styles.foot}>
          <span className={styles.who}>{t('common.signedInAs', { email })}</span>
          <button type="button" onClick={signOut}>
            <Icon name="signOut" /> {t('common.signOut')}
          </button>
        </div>
      </aside>

      <main className={styles.content}>
        <Outlet />
      </main>
    </div>
  )
}
