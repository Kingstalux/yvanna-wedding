import { useT } from '../../i18n/LanguageProvider'
import { useInvitation } from '../InvitationProvider'
import { Sprig } from '../ornaments/Botanical'

/**
 * "Un mot de notre part": a personal letter to the guest (or the two guests
 * of a couple invitation), addressed by name and signed in their hand.
 */
export function Letter({ text, first, second }: { text: string; first: string; second: string }) {
  const { t } = useT()
  const { invitation } = useInvitation()
  const name = invitation.first_name.trim()
  const partner = invitation.kind === 'couple' ? (invitation.partner_name ?? '').trim() : ''
  const greeting = !name ? t('letter.toAll') : partner ? t('letter.toTwo', { name, partner }) : t('letter.toOne', { name })
  const paras = text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
  return (
    <section className="section band band-plum band-seam letter-sec" id="letter" aria-labelledby="letter-title">
      <article className="letter-sheet narrow">
        <p className="eyebrow center" data-reveal>
          {t('letter.eyebrow')}
        </p>
        <h2 id="letter-title" className="letter-greeting" data-write>
          {greeting}
        </h2>
        <div className="letter-body serif-body">
          {paras.map((p, i) => (
            <p key={i} className={i === 0 ? 'dropcap' : undefined} data-reveal>
              {p}
            </p>
          ))}
        </div>
        <div className="letter-sign">
          <p className="letter-closing" data-reveal>
            {t('letter.closing')}
          </p>
          <p className="letter-signature signature" data-write>
            {first} &amp; {second}
          </p>
          <Sprig className="letter-sprig" />
        </div>
      </article>
    </section>
  )
}
