import { useState, type ReactNode } from 'react'
import { useT } from '../../i18n/LanguageProvider'
import { track } from '../../lib/analytics'
import { formatFcfa } from '../../lib/rapa'
import { Sprig } from '../ornaments/Botanical'
import { useInvitation } from '../InvitationProvider'
import { rapaPhoto } from '../rapaPhotos'
import { Paragraphs, RichTitle } from './common'
import { Lightbox } from './Lightbox'
import { payWays } from './payAccounts'
import { RapaDialog } from './RapaDialog'

/**
 * The Rapa page's section: one photo of the folded fabric, a short text, the
 * price and the order button. `back` is the link back to the invitation.
 */
export function Rapa({ back }: { back?: ReactNode }) {
  const { t, pick } = useT()
  const { content } = useInvitation()
  const s = content.settings
  const [open, setOpen] = useState(false)
  const [viewing, setViewing] = useState(false)
  const photo = rapaPhoto(s.rapa_image_url)
  const description = pick(s.rapa_description_fr, s.rapa_description_en)
  const canBuy = s.rapa_enabled && payWays(s).length > 0

  return (
    <section className="section band band-velvet on-dark rapa rapa-standalone" id="rapa" aria-labelledby="rapa-title">
      {back && <div className="container">{back}</div>}
      <div className="container rapa-grid">
        <figure className="rapa-visual">
          <button type="button" className="rapa-frame" data-clip onClick={() => setViewing(true)} aria-label={t('rapa.view')}>
            <img src={photo.url} alt={t('rapa.imageAlt')} loading="lazy" decoding="async" width={photo.width ?? 660} height={photo.height ?? 688} />
            <span className="rapa-zoom" aria-hidden="true">
              {t('rapa.view')}
            </span>
          </button>
        </figure>

        <div className="rapa-body">
          <p className="eyebrow" data-reveal>
            {t('rapa.eyebrow')}
          </p>
          <h2 id="rapa-title" className="section-title" data-reveal>
            <RichTitle text={t('rapa.title')} />
          </h2>
          <Sprig className="rapa-sprig" />
          <div className="rapa-desc">
            <Paragraphs text={description || t('rapa.lede')} className="lede" />
          </div>
          <p className="rapa-price" data-reveal>
            <span className="rapa-amount">{formatFcfa(s.rapa_price)}</span>
            <span className="rapa-unit">{t('rapa.perUnit')}</span>
          </p>
          <div className="rapa-cta" data-reveal>
            {canBuy ? (
              <button
                type="button"
                className="btn btn-gold btn-large"
                onClick={() => {
                  track('rapa_order_start')
                  setOpen(true)
                }}
              >
                {t('rapa.buy')}
              </button>
            ) : (
              <p className="muted-dark">{t('rapa.unavailable')}</p>
            )}
          </div>
        </div>
      </div>

      {open && <RapaDialog photo={photo.url} onClose={() => setOpen(false)} />}
      {viewing && <Lightbox photos={[photo]} index={0} onIndex={() => {}} onClose={() => setViewing(false)} />}
    </section>
  )
}
