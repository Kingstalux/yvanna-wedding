import { useT } from '../../i18n/LanguageProvider'
import { BrandLogo } from '../ornaments/BrandLogo'
import { Flourish } from '../ornaments/Ornaments'

export function LoadingScreen() {
  const { t } = useT()
  return (
    <div className="state-screen band on-dark" role="status">
      <BrandLogo size={150} className="state-mono" />
      <Flourish className="flourish state-pulse" />
      <p className="eyebrow">{t('state.loading')}</p>
    </div>
  )
}

export function LoadErrorScreen({ onRetry }: { onRetry: () => void }) {
  const { t } = useT()
  return (
    <div className="state-screen band on-dark" role="alert">
      <h1 className="section-title">{t('state.errorTitle')}</h1>
      <p className="lede">{t('state.errorText')}</p>
      <button type="button" className="btn btn-gold" onClick={onRetry}>
        {t('state.retry')}
      </button>
    </div>
  )
}
