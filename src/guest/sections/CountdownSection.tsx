import { useT } from '../../i18n/LanguageProvider'
import { Countdown } from './Countdown'

/**
 * A slim band under the hero: one line saying what is being counted down to,
 * then four gold-ringed medallions on a hairline.
 */
export function CountdownSection({ target, line }: { target: string; line: string }) {
  const { t } = useT()
  return (
    <section className="band band-plum on-dark countdown" id="countdown" aria-labelledby="countdown-title">
      <div className="container cd-wrap" data-reveal>
        <h2 id="countdown-title" className="cd-line">
          <span className="cd-eyebrow">{t('countdown.eyebrow')}</span>
          {line && (
            <>
              <i className="cd-gem" aria-hidden="true" />
              <span className="cd-when">{line}</span>
            </>
          )}
        </h2>
        <Countdown target={target} />
      </div>
    </section>
  )
}
