import { useT } from '../../i18n/LanguageProvider'
import { mapsUrl } from '../../lib/maps'
import { formatDayLong, formatTime } from '../../lib/time'
import { Flourish } from '../ornaments/Ornaments'
import type { WeddingEvent } from '../types'
import { RichTitle } from './common'

function Directions({ ev }: { ev: WeddingEvent }) {
  const { t } = useT()
  const url = mapsUrl(ev.maps_query || [ev.venue, ev.city].filter(Boolean).join(', '))
  if (!url) return null
  return (
    <a
      className="btn btn-small ev-map"
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t('programme.directionsLabel', { venue: ev.venue || ev.city })}
    >
      <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
        <path
          d="M8 15s5-4.6 5-8.5A5 5 0 0 0 3 6.5C3 10.4 8 15 8 15Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.2"
        />
        <circle cx="8" cy="6.5" r="1.7" fill="none" stroke="currentColor" strokeWidth="1.2" />
      </svg>
      {t('programme.directions')}
    </a>
  )
}

function EventTime({ ev }: { ev: WeddingEvent }) {
  const { t, lang } = useT()
  return (
    <p className="ev-time">
      <span className="ev-hour">{formatTime(ev.starts_at, lang)}</span>
      {ev.time_tbc && <span className="ev-tbc">{t('programme.tbc')}</span>}
    </p>
  )
}

export function Programme({ events, showRapa }: { events: WeddingEvent[]; showRapa: boolean }) {
  const { t, pick, lang } = useT()
  const traditional = events.filter((e) => e.day_group === 'traditional')
  const yaounde = events.filter((e) => e.day_group === 'yaounde')

  return (
    <section className="programme" id="programme" aria-labelledby="programme-title">
      <div className="section band band-seam on-dark programme-intro">
        <header className="section-head container">
          <p className="eyebrow" data-reveal>
            {t('programme.eyebrow')}
          </p>
          <h2 id="programme-title" className="section-title" data-reveal>
            <RichTitle text={t('programme.title')} />
          </h2>
          <p className="lede" data-reveal>
            {t('programme.lede')}
          </p>
        </header>
        {events.length === 0 && <p className="center muted">{t('programme.empty')}</p>}
      </div>

      {traditional.map((ev) => (
        <article key={ev.id} className="section band on-dark trad" aria-labelledby={`ev-${ev.id}`}>
          <div className="container trad-grid">
            <div className="trad-date" data-reveal>
              <span className="trad-day">
                {new Intl.DateTimeFormat(lang === 'fr' ? 'fr-FR' : 'en-GB', {
                  weekday: 'long',
                  timeZone: 'Africa/Douala',
                }).format(new Date(ev.starts_at))}
              </span>
              <span className="trad-num">
                {new Intl.DateTimeFormat('fr-FR', { day: 'numeric', timeZone: 'Africa/Douala' }).format(
                  new Date(ev.starts_at),
                )}
              </span>
              <span className="trad-month">
                {new Intl.DateTimeFormat(lang === 'fr' ? 'fr-FR' : 'en-GB', {
                  month: 'long',
                  year: 'numeric',
                  timeZone: 'Africa/Douala',
                }).format(new Date(ev.starts_at))}
              </span>
            </div>
            <div className="trad-body">
              <h3 id={`ev-${ev.id}`} className="trad-title" data-reveal>
                {pick(ev.title_fr, ev.title_en)}
              </h3>
              <div data-reveal>
                <EventTime ev={ev} />
              </div>
              <p className="ev-venue" data-reveal>
                {ev.venue}
                {ev.city && <span className="ev-city">{ev.city}</span>}
              </p>
              {pick(ev.description_fr, ev.description_en) && (
                <p className="ev-desc" data-reveal>
                  {pick(ev.description_fr, ev.description_en)}
                </p>
              )}
              <div className="ev-actions" data-reveal>
                <Directions ev={ev} />
                {showRapa && (
                  <a className="btn btn-gold btn-small" href="#rapa">
                    {t('programme.rapaLink')}
                  </a>
                )}
              </div>
            </div>
          </div>
        </article>
      ))}

      {yaounde.length > 0 && (
        <div className="section paper yaounde">
          <div className="container">
            <header className="yaounde-head" data-reveal>
              <p className="eyebrow">{t('programme.yaounde')}</p>
              <p className="yaounde-date">{formatDayLong(yaounde[0].starts_at, lang)} 2027</p>
              <Flourish className="flourish" />
            </header>
            <ol className="timeline">
              {yaounde.map((ev) => (
                <li key={ev.id} className="tl-item" aria-labelledby={`ev-${ev.id}`}>
                  <div className="tl-time" data-reveal>
                    <EventTime ev={ev} />
                  </div>
                  <span className="tl-dot" aria-hidden="true" />
                  <div className="tl-body" data-reveal>
                    <h3 id={`ev-${ev.id}`} className="tl-title">
                      {pick(ev.title_fr, ev.title_en)}
                    </h3>
                    <p className="ev-venue">
                      {ev.venue}
                      {ev.city && <span className="ev-city">{ev.city}</span>}
                    </p>
                    {pick(ev.description_fr, ev.description_en) && (
                      <p className="ev-desc">{pick(ev.description_fr, ev.description_en)}</p>
                    )}
                    <Directions ev={ev} />
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </section>
  )
}
