import { Link } from 'react-router'
import { useT } from '../../i18n/LanguageProvider'
import { track } from '../../lib/analytics'
import { useInvitation } from '../InvitationProvider'
import { Gem } from '../ornaments/Ornaments'
import { SectionHead } from './common'
import { payWays } from './payAccounts'

/**
 * The invitation's gift section: a short word and a link to the gift page,
 * where guests find the list and, if the couple allows it, the donation.
 */
export function Gifts() {
  const { t } = useT()
  const { token, preview, content } = useInvitation()
  const s = content.settings
  const canDonate = s.show_donation && payWays(s).some((w) => w.provider)
  const hasList = content.registryCount > 0
  const to = `/i/${encodeURIComponent(token)}/cadeaux${preview ? '?preview=1' : ''}`

  return (
    <section className="section band band-royal band-seam on-dark gifts" id="gifts" aria-labelledby="gifts-title">
      <div className="narrow center">
        <SectionHead id="gifts-title" eyebrow="gifts.eyebrow" title="gifts.title" />
        <div className="gifts-card" data-reveal>
          <Gem className="gifts-gem" />
          <p className="lede">{t('gifts.teaser')}</p>
          {/* Always offered: the gift page loads the list fresh, so gifts
              added after this invitation was opened still show there. */}
          <div className="gifts-actions">
            <Link className="btn btn-gold btn-large" to={to} viewTransition onClick={() => track('gifts_page_open')}>
              {t(hasList || !canDonate ? 'gifts.browse' : 'gifts.open')}
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
