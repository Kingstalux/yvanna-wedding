import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { Button } from '../components/Button'
import { useAuth } from './AuthProvider'
import { useStudioT } from './i18n/StudioLanguage'

/**
 * Guards every studio page:
 *  - not signed in      → the login page (and back here afterwards)
 *  - signed in, but not one of the couple's accounts → a polite refusal
 *  - the couple         → the page
 */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const { auth, signOut } = useAuth()
  const { t } = useStudioT()
  const location = useLocation()

  if (auth.status === 'loading') {
    return (
      <p role="status" style={{ padding: 96, textAlign: 'center', color: 'var(--muted)' }}>
        {t('common.loadingStudio')}
      </p>
    )
  }

  if (auth.status === 'signedOut') {
    const next = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`/admin/login?next=${next}`} replace />
  }

  if (auth.status === 'notAdmin') {
    return (
      <main
        style={{
          minHeight: '100dvh',
          display: 'grid',
          placeContent: 'center',
          gap: 20,
          padding: 24,
          textAlign: 'center',
        }}
      >
        <h1 className="section-title">{t('common.notAdminTitle')}</h1>
        <p style={{ maxWidth: 460, margin: '0 auto', color: 'var(--muted)' }}>{t('common.notAdminText', { email: auth.email })}</p>
        <div>
          <Button onClick={signOut}>{t('common.signOut')}</Button>
        </div>
      </main>
    )
  }

  return children
}
