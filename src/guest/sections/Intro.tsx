import { useT } from '../../i18n/LanguageProvider'
import { PhotoPlaceholder } from '../ornaments/Ornaments'
import type { GalleryPhoto } from '../types'
import { Paragraphs, SectionHead } from './common'

/**
 * The couple together: up to three of their photos composed as one collage
 * (a large photo with two smaller ones tucked against it), beside the text.
 */
export function Intro({
  first,
  second,
  text,
  photos,
}: {
  first: string
  second: string
  text: string
  photos: GalleryPhoto[]
}) {
  const { pick } = useT()
  const names = `${first} & ${second}`
  const slots = [0, 1, 2].map((i) => photos[i] ?? null)

  return (
    <section className="section band band-velvet band-seam on-dark intro" id="intro" aria-labelledby="intro-title">
      <div className="container">
        <SectionHead id="intro-title" eyebrow="intro.eyebrow" title="intro.title" />
        <div className={`intro-layout has-${Math.max(1, photos.length)}`}>
          <div className="intro-collage">
            {slots.map((p, i) =>
              p || i === 0 ? (
                <figure key={i} className={`collage-photo c${i + 1}`} data-parallax={i === 0 ? undefined : i === 1 ? 5 : -5}>
                  <div className="collage-frame" data-clip>
                    {p ? (
                      <img
                        src={p.url}
                        alt={pick(p.caption_fr, p.caption_en) || names}
                        loading="lazy"
                        decoding="async"
                        width={p.width ?? 800}
                        height={p.height ?? 1000}
                      />
                    ) : (
                      <PhotoPlaceholder label={names} tone="purple" />
                    )}
                  </div>
                </figure>
              ) : null,
            )}
            <span className="collage-ring" aria-hidden="true" />
          </div>
          <div className="intro-text">
            <p className="intro-names script" data-write>
              {first} <span className="amp">&amp;</span> {second}
            </p>
            <span className="intro-rule" aria-hidden="true">
              <i />
              <b />
              <i />
            </span>
            <Paragraphs text={text} className="serif-body" />
          </div>
        </div>
      </div>
    </section>
  )
}
