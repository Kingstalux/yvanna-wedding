import { Fragment, useRef } from 'react'
import { useStorySequence } from '../../hooks/useStorySequence'
import { useT } from '../../i18n/LanguageProvider'
import { Flourish } from '../ornaments/Ornaments'
import type { StoryChapter } from '../types'
import { SectionHead } from './common'

/** A paragraph split into word spans, with the gold nib that writes them. */
function InkParagraph({ text }: { text: string }) {
  const tokens = text.split(/(\s+)/)
  return (
    <p className="ink-p" data-ink>
      {tokens.map((tok, i) =>
        /^\s+$/.test(tok) ? (
          <Fragment key={i}>{tok}</Fragment>
        ) : (
          <span key={i} className="ink-w">
            {tok}
          </span>
        ),
      )}
      <span className="ink-nib" aria-hidden="true">
        <svg viewBox="0 0 24 24">
          <path d="M3 21 L9.5 14.5 M9.5 14.5 L19 5 L21 7 L11.5 16.5 Z" />
          <circle cx="3" cy="21" r="1.2" />
        </svg>
      </span>
    </p>
  )
}

export function Story({ chapters }: { chapters: StoryChapter[] }) {
  const { t, pick, lang } = useT()
  const root = useRef<HTMLElement>(null)
  useStorySequence(root, [lang, chapters])

  return (
    <section className="section paper-cream story" id="story" aria-labelledby="story-title" ref={root} data-sequence>
      <div className="container">
        <SectionHead id="story-title" eyebrow="story.eyebrow" title="story.title" lede="story.lede" />

        <ol className="story-chapters">
          {chapters.map((c, i) => {
            const title = pick(c.title_fr, c.title_en)
            const body = pick(c.body_fr, c.body_en)
            const date = pick(c.date_label_fr, c.date_label_en)
            return (
              <li key={c.id} data-chapter className={`chapter${i % 2 ? ' is-even' : ''}${c.photo_url ? '' : ' no-photo'}`}>
                <div className="chapter-media">
                  <span className="chapter-num" aria-hidden="true">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <div className="chapter-photo" data-clip>
                    {c.photo_url && (
                      <img src={c.photo_url} alt={title} loading="lazy" decoding="async" width={900} height={1125} />
                    )}
                  </div>
                </div>
                <div className="chapter-text">
                  {!c.photo_url && (
                    <span className="chapter-num-inline" aria-hidden="true">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                  )}
                  {date && (
                    <p className="chapter-date script" data-write>
                      {date}
                    </p>
                  )}
                  <h3 className="chapter-title" data-reveal>
                    {title}
                  </h3>
                  <div className="chapter-body">
                    {body
                      .split(/\n\s*\n/)
                      .map((p) => p.trim())
                      .filter(Boolean)
                      .map((p, j) => (
                        <InkParagraph key={j} text={p} />
                      ))}
                  </div>
                </div>
              </li>
            )
          })}
        </ol>

        <div className="story-end" data-story-end>
          <Flourish className="story-flourish" draw />
          <p className="script">{t('story.end')}</p>
        </div>
      </div>
    </section>
  )
}
