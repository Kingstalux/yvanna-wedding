import { useEffect, useRef, useState } from 'react'
import { useT } from '../../i18n/LanguageProvider'
import { useInvitation } from '../InvitationProvider'
import { Blossom } from '../ornaments/Botanical'
import { CarouselArrows } from './Carousel'
import { useCarousel } from './useCarousel'
import { SectionHead } from './common'

const dateFmt = (iso: string, lang: string) =>
  new Intl.DateTimeFormat(lang === 'fr' ? 'fr-FR' : 'en-GB', {
    day: 'numeric',
    month: 'long',
    timeZone: 'Africa/Douala',
  }).format(new Date(iso))

const AUTO_MS = 7000

/**
 * The guests' approved wishes, as a slow carousel. Messages are written in
 * the reply form; this section only displays them.
 */
export function GuestBook() {
  const { t, lang } = useT()
  const { invitation } = useInvitation()
  const wishes = invitation.wishes.filter((w) => w.status === 'approved')
  const { track, index, goTo, onKeyDown } = useCarousel(wishes.length)
  const region = useRef<HTMLDivElement>(null)
  const [paused, setPaused] = useState(false)

  // Gentle auto-advance, paused while the visitor reads, hovers or focuses,
  // and never under reduced motion.
  useEffect(() => {
    if (wishes.length < 2 || paused) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const el = region.current
    let visible = false
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting), { threshold: 0.4 })
    if (el) io.observe(el)
    const id = window.setInterval(() => {
      if (visible && document.visibilityState === 'visible') goTo(index + 1)
    }, AUTO_MS)
    return () => {
      window.clearInterval(id)
      io.disconnect()
    }
  }, [wishes.length, paused, index, goTo])

  return (
    <section className="section band band-plum band-seam on-dark wishes" id="wishes" aria-labelledby="wishes-title">
      <div className="container">
        <SectionHead id="wishes-title" eyebrow="wishes.eyebrow" title="wishes.title" lede="wishes.lede" />
      </div>

      {wishes.length === 0 ? (
        <p className="wish-empty center" data-reveal>
          {t('wishes.empty')}
        </p>
      ) : (
        <div
          ref={region}
          className="wish-car"
          role="region"
          aria-roledescription="carousel"
          aria-label={t('wishes.label')}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
          onTouchStart={() => setPaused(true)}
          data-reveal
        >
          <div className="car-track wish-track" ref={track} tabIndex={0} onKeyDown={onKeyDown}>
            {wishes.map((w, i) => (
              <article key={w.id} className={`car-slide wish${i === index ? ' is-current' : ''}`} aria-roledescription="slide">
                <Blossom size={22} className="wish-mark" />
                <blockquote>
                  <p>{w.message}</p>
                </blockquote>
                <footer>
                  <span className="wish-author signature">{w.author}</span>
                  <span className="wish-date">{dateFmt(w.created_at, lang)}</span>
                </footer>
              </article>
            ))}
          </div>
          {wishes.length > 1 && (
            <CarouselArrows onPrev={() => goTo(index - 1)} onNext={() => goTo(index + 1)} prevLabel={t('wishes.prev')} nextLabel={t('wishes.next')}>
              <p className="car-count" aria-hidden="true">
                <span>{String(index + 1).padStart(2, '0')}</span>
                <i />
                <span>{String(wishes.length).padStart(2, '0')}</span>
              </p>
            </CarouselArrows>
          )}
        </div>
      )}

    </section>
  )
}
