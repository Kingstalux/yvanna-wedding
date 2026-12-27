import { Icon } from '../../components/Icon'
import { useT } from '../../i18n/LanguageProvider'
import { scrollToSection } from '../scrollToSection'
import { CornerSprig } from '../ornaments/Botanical'
import { Flourish } from '../ornaments/Ornaments'
import { WithAmp } from './common'

export function Hero({
  first,
  second,
  guestName,
  photo,
  mobilePhoto,
  dates,
}: {
  first: string
  second: string
  guestName: string
  photo: string | null
  /** The phone version; without one, phones get the desktop photo. */
  mobilePhoto: string | null
  /** "13 & 20 février 2027", from the Programme. */
  dates: string
}) {
  const { t } = useT()
  return (
    <section className={`hero band on-dark${photo || mobilePhoto ? ' has-photo' : ''}`} id="top" aria-labelledby="hero-names">
      {(photo || mobilePhoto) && (
        <div className="hero-photo" aria-hidden="true">
          {/* One image is downloaded: the browser picks the source for the screen. */}
          <picture>
            {mobilePhoto && photo && <source media="(max-width: 700px)" srcSet={mobilePhoto} />}
            <img src={photo ?? mobilePhoto!} alt="" decoding="async" fetchPriority="high" />
          </picture>
        </div>
      )}
      <div className="hero-frame" aria-hidden="true">
        <CornerSprig className="hero-corner br" />
      </div>
      <div className="hero-inner">
        {guestName && (
          <p className="hero-dear">
            <WithAmp text={t('hero.dear', { name: guestName })} />
          </p>
        )}
        <p className="eyebrow">{t('hero.families')}</p>
        <h1 id="hero-names" className="hero-names">
          <span className="hero-n1">{first}</span>
          <span className="hero-amp">&amp;</span>
          <span className="hero-n2">{second}</span>
        </h1>
        <Flourish className="hero-flourish" />
        <p className="hero-invite">{t('hero.invite')}</p>
        {dates && <p className="hero-dates">{dates}</p>}
        <a
          className="hero-scroll"
          href="#countdown"
          onClick={(e) => {
            if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
            e.preventDefault()
            scrollToSection('countdown')
          }}
        >
          <span>{t('hero.scroll')}</span>
          <Icon name="chevronDown" size={15} />
        </a>
      </div>
    </section>
  )
}
