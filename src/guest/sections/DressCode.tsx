import { Link } from 'react-router'
import { useT } from '../../i18n/LanguageProvider'
import { track } from '../../lib/analytics'
import type { MessageKey } from '../../i18n/fr'
import { useInvitation } from '../InvitationProvider'
import type { DayGroup, Settings, WeddingEvent } from '../types'
import { dayFacts } from '../weddingFacts'
import { Paragraphs, SectionHead } from './common'

const HEX = /^#[0-9a-f]{6}$/i

const DAYS: { group: DayGroup; title: MessageKey; fr: keyof Settings; en: keyof Settings }[] = [
  { group: 'traditional', title: 'rsvp.trad.title', fr: 'dress_traditional_fr', en: 'dress_traditional_en' },
  { group: 'yaounde', title: 'rsvp.yao.title', fr: 'dress_yaounde_fr', en: 'dress_yaounde_en' },
]

/**
 * The couple's dress-code text (or a gentle "coming soon"), the dress for
 * each wedding day the guest is invited to, the wedding colours as swatches,
 * and any dress note on a single ceremony of the Programme.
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
  const general = pick(s.dress_fr, s.dress_en)
  const days = DAYS.flatMap((d) => {
    const facts = dayFacts(events, d.group, lang, pick)
    const text = pick(String(s[d.fr] ?? ''), String(s[d.en] ?? '')).trim()
    const rapa = d.group === 'traditional' && showRapa
    if (!facts || (!text && !rapa)) return []
    const date = facts.when.charAt(0).toUpperCase() + facts.when.slice(1)
    // One ceremony: its venue (as on the countdown). Several: their town.
    const place = facts.first === facts.last ? facts.first.venue.trim() || facts.first.city.trim() : (facts.first.city.split(',').pop() ?? '').trim()
    return [{ ...d, text, rapa, line: [date, place].filter(Boolean).join(' · ') }]
  })
  const perEvent = events.filter((e) => pick(e.dress_fr, e.dress_en).trim())
  const swatches = (Array.isArray(s.dress_colours) ? s.dress_colours : []).filter((c) => HEX.test(c?.hex ?? ''))
  const soon = !general.trim() && days.every((d) => !d.text)

  return (
    <section className="section band band-velvet band-seam on-dark dress" id="dress" aria-labelledby="dress-title">
      <div className="narrow">
        <SectionHead id="dress-title" eyebrow="dress.eyebrow" title="dress.title" />
        {(general.trim() || soon) && (
          <div className="dress-general">
            {general.trim() ? <Paragraphs text={general} className="serif-body center" /> : <p className="serif-body center">{t('dress.soon')}</p>}
          </div>
        )}
        {days.length > 0 && (
          <dl className={`dress-days n${days.length}`}>
            {days.map((d) => (
              <div key={d.group} className="dress-item dress-day" data-reveal>
                <dt>
                  {t(d.title)}
                  <span className="dress-when">{d.line}</span>
                </dt>
                <dd>
                  {d.text && <span>{d.text}</span>}
                  {d.rapa && (
                    <>
                      <span className="dress-rapa">{t('dress.rapaNote')}</span>
                      <Link className="btn btn-gold btn-small dress-rapa-btn" to={rapaPage} viewTransition onClick={() => track('rapa_page_open')}>
                        {t('dress.rapaButton')}
                      </Link>
                    </>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        )}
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
