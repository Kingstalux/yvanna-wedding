import { useT } from '../../i18n/LanguageProvider'
import { Flourish } from '../ornaments/Ornaments'
import { BrandLogo } from '../ornaments/BrandLogo'

export function Footer({ first, second }: { first: string; second: string }) {
  const { t } = useT()
  return (
    <footer className="site-footer band on-dark">
      <BrandLogo size={132} className="ft-mono" lazy />
      <p className="ft-names script">
        {first} <span className="amp">&amp;</span> {second}
      </p>
      <Flourish className="flourish" />
      <p className="eyebrow">{t('footer.dates')}</p>
      <p className="eyebrow">{t('footer.places')}</p>
      <p className="ft-love signature">{t('footer.love')}</p>
    </footer>
  )
}
