import { gsap } from 'gsap'
import { useLayoutEffect, useRef, useState } from 'react'
import { useT } from '../../i18n/LanguageProvider'
import { CornerSprig } from '../ornaments/Botanical'
import { Flourish } from '../ornaments/Ornaments'
import { WithAmp } from '../sections/common'
import { LangSwitch } from '../sections/LangSwitch'
import { BrandLogo } from '../ornaments/BrandLogo'
import { WaxSeal } from './WaxSeal'
import './cover.css'

/**
 * The opening screen: a purple envelope sealed in gold wax.
 *
 * "Ouvrir mon invitation" is the tap browsers require before music may play,
 * so it starts the song, then plays one timeline: the seal cracks, the flap
 * folds back, the card rises out of the envelope, and the whole cover lifts
 * away like a page to reveal the invitation underneath.
 * Reduced motion: a short cross-fade.
 */
export function EnvelopeCover({
  first,
  second,
  guestName,
  onOpen,
  onOpened,
}: {
  first: string
  second: string
  guestName: string
  /** Called on the tap itself (starts the music). */
  onOpen: () => void
  /** Called once the cover has gone. */
  onOpened: () => void
}) {
  const { t } = useT()
  const root = useRef<HTMLDivElement>(null)
  const [opening, setOpening] = useState(false)
  const initials = [first.charAt(0), second.charAt(0)] as const

  // Keep the page underneath still while the cover is up.
  useLayoutEffect(() => {
    const html = document.documentElement
    html.classList.add('cover-up')
    return () => html.classList.remove('cover-up')
  }, [])

  // A slow breath while waiting.
  useLayoutEffect(() => {
    const env = root.current?.querySelector('.cv-envelope')
    if (!env) return
    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.fromTo(
        root.current!.querySelectorAll('.cv-in'),
        { autoAlpha: 0, y: 14 },
        { autoAlpha: 1, y: 0, duration: 1.1, ease: 'power3.out', stagger: 0.12, delay: 0.1 },
      )
      gsap.to(env, { y: -6, duration: 3, ease: 'sine.inOut', yoyo: true, repeat: -1 })
    })
    return () => mm.revert()
  }, [])

  const open = () => {
    if (opening) return
    setOpening(true)
    onOpen()
    const el = root.current!
    const q = (s: string) => el.querySelector<HTMLElement>(s)!
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    gsap.killTweensOf(q('.cv-envelope'))

    if (reduce) {
      gsap.to(el, { autoAlpha: 0, duration: 0.4, onComplete: onOpened })
      return
    }

    const flap = q('.cv-flap')
    const tl = gsap.timeline({ defaults: { ease: 'power2.inOut' }, onComplete: onOpened })
    tl.to(q('.cv-envelope'), { y: 0, duration: 0.25 })
      .to(q('.cv-cta'), { autoAlpha: 0, y: 10, duration: 0.35 }, 0)
      // the seal cracks and falls away
      .to(q('.seal-left'), { xPercent: -14, yPercent: 10, rotate: -16, autoAlpha: 0, duration: 0.6, ease: 'power2.in' }, 0.1)
      .to(q('.seal-right'), { xPercent: 14, yPercent: 12, rotate: 14, autoAlpha: 0, duration: 0.6, ease: 'power2.in' }, 0.1)
      // the flap folds back; it passes behind the card at 90°
      .to(flap, { rotateX: 180, duration: 0.9 }, 0.35)
      .set(flap, { zIndex: 1 }, 0.8)
      // the card rises out of the envelope
      .to(q('.cv-card'), { yPercent: -62, duration: 1, ease: 'power3.out' }, 1.05)
      .to(q('.cv-envelope'), { y: 26, duration: 1, ease: 'power2.out' }, 1.05)
      .to(q('.cv-text'), { autoAlpha: 0, y: -16, duration: 0.6 }, 1.2)
      // and the whole cover lifts away like a page being turned
      .to(el, { yPercent: -100, duration: 1.15, ease: 'power3.inOut' }, 2.05)
  }

  return (
    <div
      className="cover"
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-labelledby="cover-names"
      data-opening={opening || undefined}
    >
      <div className="cv-frame" aria-hidden="true">
        <CornerSprig className="cv-corner cv-tl" />
        <CornerSprig className="cv-corner cv-tr" />
        <CornerSprig className="cv-corner cv-bl" />
        <CornerSprig className="cv-corner cv-br" />
      </div>

      <div className="cv-lang cv-in">
        <LangSwitch tone="dark" />
      </div>

      <div className="cv-inner">
        <div className="cv-text">
          <p className="cv-invited cv-in">{t('cover.invited')}</p>
          <h1 id="cover-names" className="cv-names cv-in">
            <span>{first}</span>
            <span className="cv-amp">&amp;</span>
            <span>{second}</span>
          </h1>
          <Flourish className="cv-flourish cv-in" />
          <p className="cv-month cv-in">{t('cover.month')}</p>
        </div>

        <div className="cv-envelope cv-in" aria-hidden="true">
          <div className="cv-back" />
          <div className="cv-card">
            <div className="cv-card-inner">
              <BrandLogo size={120} className="cv-card-mono" />
              <span className="cv-card-date">13 · 20 · 02 · 2027</span>
            </div>
          </div>
          <div className="cv-pocket">
            <div className="cv-address">
              <span className="cv-dear">{guestName ? t('cover.dear') : t('cover.envelope')}</span>
              {guestName && (
                <span className="cv-guest">
                  <WithAmp text={guestName} />
                </span>
              )}
            </div>
          </div>
          <div className="cv-flap">
            <div className="cv-flap-shape" />
            <WaxSeal initials={initials} />
          </div>
        </div>

        <div className="cv-cta cv-in">
          <button type="button" className="btn btn-gold cv-open" onClick={open} disabled={opening}>
            {t('cover.open')}
          </button>
        </div>
      </div>
    </div>
  )
}
