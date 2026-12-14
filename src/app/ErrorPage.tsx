import { useEffect } from 'react'
import { useRouteError } from 'react-router'
import { useT } from '../i18n/LanguageProvider'

/**
 * Shown instead of a blank screen when a page crashes, or when part of the
 * site can't be downloaded after a deploy. Reloading fixes both.
 */
export function ErrorPage() {
  const { t } = useT()
  const error = useRouteError()

  useEffect(() => {
    console.error(error)
    document.title = t('error.crashTitle')
  }, [error, t])

  return (
    <main className="state-screen band on-dark" role="alert">
      <h1 className="section-title">{t('error.crashTitle')}</h1>
      <p className="lede">{t('error.crashBody')}</p>
      <button type="button" className="btn btn-gold" onClick={() => window.location.reload()}>
        {t('error.reload')}
      </button>
    </main>
  )
}
