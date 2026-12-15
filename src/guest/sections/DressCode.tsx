import { Link } from 'react-router'
import { useT } from '../../i18n/LanguageProvider'
import { useInvitation } from '../InvitationProvider'
import type { Settings, WeddingEvent } from '../types'
import { Paragraphs, SectionHead } from './common'

const HEX = /^#[0-9a-f]{6}$/i

/**
 * The dress code: a free choice between the wedding Rapa (with the button to
 * the Rapa page when it is offered) and an elegant outfit, on any day. Then
 * the wedding colours as swatches, and any dress note on a single ceremony of
 * the Programme. The couple's optional general text comes first.
 */
export function DressCode({
  settings: s,
  events,
  showRapa,
}: {
  settings: Settings
  events: WeddingEvent[]
  showRapa: boolean
}) {
  const { t, pick, lang } = useT()
  const { token, preview } = useInvitation()
  const rapaPage = `/i/${encodeURIComponent(token)}/rapa${preview ? '?preview=1' : ''}`
  const general = pick(s.dress_fr, s.dress_en).trim()
  // The two per-day columns hold the two options' texts (see the migration of 2026-12-20).
  const rapaText = pick(s.dress_traditional_fr, s.dress_traditional_en).trim()
  const elegantText = pick(s.dress_yaounde_fr, s.dress_yaounde_en).trim()
  const rapa = showRapa || Boolean(rapaText)
  // The couple's name for it in this language, else the translated default (no French fallback in English).
  const rapaName = (lang === 'en' ? s.rapa_name_en : s.rapa_name_fr).trim() || t('dress.rapa')
  const perEvent = events.filter((e) => pick(e.dress_fr, e.dress_en).trim())
  const swatches = (Array.isArray(s.dress_colours) ? s.dress_colours : []).filter((c) => HEX.test(c?.hex ?? ''))

  return (
    <section className="section band band-velvet band-seam on-dark dress" id="dress" aria-labelledby="dress-title">
      <div className="narrow">
        <SectionHead id="dress-title" eyebrow="dress.eyebrow" title="dress.title" />
        {general && (
          <div className="dress-general">
            <Paragraphs text={general} className="serif-body center" />
          </div>
        )}
        {rapa && <p className="dress-choice">{t('dress.choice')}</p>}
        <div className={`dress-options${rapa ? ' n2' : ''}`}>
          {rapa && (
            <>
              <div className="dress-item dress-option" data-reveal>
                <h3>{rapaName}</h3>
                {rapaText && <p>{rapaText}</p>}
                {showRapa && (
                  <Link className="btn btn-gold btn-small dress-rapa-btn" to={rapaPage} viewTransition>
                    {t('dress.rapaButton')}
                  </Link>
                )}
              </div>
              <p className="dress-or" aria-hidden="true">
                <span>{t('dress.or')}</span>
              </p>
            </>
          )}
          <div className="dress-item dress-option" data-reveal>
            <h3>{t('dress.elegant')}</h3>
            {elegantText && <p>{elegantText}</p>}
          </div>
        </div>
        {swatches.length > 0 && (
          <div className="dress-colours" data-reveal>
            <p className="eyebrow">{t('dress.colours')}</p>
            <ul>
              {swatches.map((c, i) => (
                <li key={`${c.hex}-${i}`}>
                  <span className="dress-dot" style={{ background: c.hex }} aria-hidden="true" />
                  <span className="dress-name">{pick(c.name_fr, c.name_en) || c.hex}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {perEvent.length > 0 && (
          <dl className="dress-list">
            {perEvent.map((e) => (
              <div key={e.id} className="dress-item" data-reveal>
                <dt>{pick(e.title_fr, e.title_en)}</dt>
                <dd>{pick(e.dress_fr, e.dress_en)}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </section>
  )
}
