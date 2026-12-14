import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button } from '../../components/Button'
import { TextField } from '../../components/Form'
import { useAuth } from '../AuthProvider'
import { useStudioT } from '../i18n/StudioLanguage'
import styles from './Login.module.css'

/**
 * Route: /admin/reset-password. The link in the reset email opens this page;
 * Supabase reads the one-time code from the address and signs the account in
 * temporarily, so the new password can be saved.
 */
export function ResetPasswordPage() {
  const { auth, updatePassword } = useAuth()
  const { t } = useStudioT()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const signedIn = auth.status === 'admin' || auth.status === 'notAdmin'

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (password.length < 8) return setError(t('auth.reset.errLength'))
    if (password !== confirm) return setError(t('auth.reset.errMatch'))
    setBusy(true)
    const problem = await updatePassword(password)
    setBusy(false)
    if (problem) setError(problem)
    else navigate('/admin', { replace: true })
  }

  return (
    <main className={styles.formSide} style={{ minHeight: '100dvh' }}>
      <form className={styles.form} onSubmit={onSubmit} noValidate>
        <h1 className="display" style={{ fontSize: 34 }}>
          {t('auth.reset.title')}
        </h1>

        {auth.status === 'loading' ? (
          <p className="muted" role="status">
            {t('auth.reset.checking')}
          </p>
        ) : !signedIn ? (
          <>
            <p className={styles.error} role="alert">
              {t('auth.reset.expired')}
            </p>
            <Link to="/admin/login">{t('auth.backToSignIn')}</Link>
          </>
        ) : (
          <>
            <TextField
              look="box"
              label={t('auth.reset.newPassword')}
              type="password"
              autoComplete="new-password"
              hint={t('auth.reset.hint')}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <TextField
              look="box"
              label={t('auth.reset.repeat')}
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
            {error && (
              <p className={styles.error} role="alert">
                {error}
              </p>
            )}
            <Button type="submit" loading={busy}>
              {t('common.save')}
            </Button>
          </>
        )}
      </form>
    </main>
  )
}
