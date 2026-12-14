import { useState, type FormEvent } from 'react'
import { Navigate, useSearchParams } from 'react-router'
import { Button } from '../../components/Button'
import { TextField } from '../../components/Form'
import { useAuth } from '../AuthProvider'
import { useStudioT } from '../i18n/StudioLanguage'
import styles from './Login.module.css'

/** Only allow returning to studio pages after sign-in (never to another site). */
function safeNext(next: string | null): string {
  return next && next.startsWith('/admin') ? next : '/admin'
}

export function LoginPage() {
  const { auth, signIn, sendPasswordReset } = useAuth()
  const { t } = useStudioT()
  const [search] = useSearchParams()
  const [mode, setMode] = useState<'signIn' | 'reset'>('signIn')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (auth.status === 'admin') return <Navigate to={safeNext(search.get('next'))} replace />

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setNotice(null)
    if (!email.trim()) return setError(t('auth.errEmail'))
    setBusy(true)
    if (mode === 'signIn') {
      // On success, the auth state changes and the <Navigate> above takes over.
      const problem = await signIn(email, password)
      if (problem) setError(problem)
    } else {
      const problem = await sendPasswordReset(email)
      if (problem) setError(problem)
      else
        setNotice(t('auth.resetSent'))
    }
    setBusy(false)
  }

  return (
    <div className={styles.page}>
      <aside className={styles.side}>
        <span className={styles.mark} aria-hidden="true">
          M&amp;Y
        </span>
        <div>
          <p className="eyebrow on-dark">{t('auth.eyebrow')}</p>
          <h1 className="display">
            {t('auth.headlineBefore')}
            <em>{t('auth.headlineEm')}</em>
            {t('auth.headlineAfter')}
          </h1>
        </div>
        <p className="eyebrow on-dark">{t('auth.features')}</p>
      </aside>

      <main className={styles.formSide}>
        <form className={styles.form} onSubmit={onSubmit} noValidate>
          <div>
            <h2 className="display" style={{ fontSize: 34 }}>
              {mode === 'signIn' ? t('auth.welcome') : t('auth.forgotTitle')}
            </h2>
            <p className="muted" style={{ marginTop: 8 }}>
              {mode === 'signIn'
                ? t('auth.signInLede')
                : t('auth.forgotLede')}
            </p>
          </div>

          <TextField
            look="box"
            label={t('auth.email')}
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          {mode === 'signIn' && (
            <div className={styles.password}>
              <TextField
                look="box"
                label={t('auth.password')}
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                className={styles.reveal}
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
              >
                {showPassword ? t('auth.hide') : t('auth.show')}
              </button>
            </div>
          )}

          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          {notice && (
            <p className={styles.notice} role="status">
              {notice}
            </p>
          )}

          <Button type="submit" loading={busy}>
            {mode === 'signIn' ? t('auth.signIn') : t('auth.sendLink')}
          </Button>

          <button
            type="button"
            className={styles.linkButton}
            onClick={() => {
              setMode(mode === 'signIn' ? 'reset' : 'signIn')
              setError(null)
              setNotice(null)
            }}
          >
            {mode === 'signIn' ? t('auth.forgotLink') : t('auth.backToSignIn')}
          </button>
        </form>
      </main>
    </div>
  )
}
