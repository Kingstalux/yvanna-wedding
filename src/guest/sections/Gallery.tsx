import { useState } from 'react'
import { useT } from '../../i18n/LanguageProvider'
import { track as trackEvent } from '../../lib/analytics'
import { PhotoPlaceholder } from '../ornaments/Ornaments'
import type { GalleryPhoto } from '../types'
import { CarouselArrows } from './Carousel'
import { useCarousel } from './useCarousel'
import { SectionHead } from './common'
import { Lightbox } from './Lightbox'

const pad2 = (n: number) => String(n).padStart(2, '0')

/**
 * The couple's photos as an editorial carousel: one large photo in the
 * centre with its neighbours peeking in, a numbered counter and the caption.
 * Tapping a photo opens it full screen.
 */
export function Gallery({ photos }: { photos: GalleryPhoto[] }) {
  const { t, pick } = useT()
  const [open, setOpen] = useState<number | null>(null)
  const { track, index, goTo, onKeyDown } = useCarousel(photos.length)
  const current = photos[index]
  const caption = current ? pick(current.caption_fr, current.caption_en) : ''

  return (
    <section className="section band band-night band-seam on-dark gallery" id="gallery" aria-labelledby="gallery-title">
      <div className="container">
        <SectionHead id="gallery-title" eyebrow="gallery.eyebrow" title="gallery.title" />
      </div>

      {photos.length === 0 ? (
        <div className="car-track gallery-track is-static">
          {[0, 1, 2].map((i) => (
            <div key={i} className="car-slide gallery-slide">
              <div className="gallery-frame">
                <PhotoPlaceholder label={t('gallery.placeholder')} tone="purple" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div
          className="gallery-car"
          role="region"
          aria-roledescription="carousel"
          aria-label={t('gallery.label')}
          data-reveal
        >
          <div className="car-track gallery-track" ref={track} tabIndex={0} onKeyDown={onKeyDown}>
            {photos.map((p, i) => {
              const c = pick(p.caption_fr, p.caption_en)
              return (
                <figure
                  key={p.id}
                  className={`car-slide gallery-slide${i === index ? ' is-current' : ''}`}
                  aria-roledescription="slide"
                  aria-label={t('lightbox.label', { n: i + 1, total: photos.length })}
                >
                  <button type="button" className="gallery-frame" onClick={() => {
                    if (i !== index) return goTo(i)
                    trackEvent('gallery_photo_open')
                    setOpen(i)
                  }} aria-label={t('gallery.open', { n: i + 1 })}>
                    <img src={p.url} alt={c} loading={i < 3 ? 'eager' : 'lazy'} decoding="async" width={p.width ?? 1200} height={p.height ?? 1500} draggable={false} />
                  </button>
                </figure>
              )
            })}
          </div>

          <div className="container gallery-foot">
            <p className="gallery-caption" aria-live="polite">
              {caption}
            </p>
            {photos.length > 1 && (
              <CarouselArrows onPrev={() => goTo(index - 1)} onNext={() => goTo(index + 1)} prevLabel={t('gallery.prev')} nextLabel={t('gallery.next')}>
                <p className="car-count" aria-hidden="true">
                  <span>{pad2(index + 1)}</span>
                  <i />
                  <span>{pad2(photos.length)}</span>
                </p>
              </CarouselArrows>
            )}
          </div>
        </div>
      )}
      {open !== null && <Lightbox photos={photos} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </section>
  )
}
