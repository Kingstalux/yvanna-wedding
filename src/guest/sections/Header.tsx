import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useT } from '../../i18n/LanguageProvider'
import type { MessageKey } from '../../i18n/fr'
import { track } from '../../lib/analytics'
import { scrollToSection } from '../scrollToSection'
import type { Music } from '../useMusic'
import { LangSwitch } from './LangSwitch'
import { BrandLogo } from '../ornaments/BrandLogo'

export type NavItem = { id: string; label: MessageKey }

/**
 * A slim bar that settles in once the visitor scrolls past the hero:
 * monogram, section menu, music toggle and language switch. The music
 * keeps playing across sections and pages; the toggle only pauses/resumes it.
 *
 * On the gift page, `invitationPath` turns the menu into links back to the
 * invitation's sections, and the bar is solid from the start.
 */
export function Header({
  initials,
  items,
  music,
  musicTitle,
  invitationPath,
}: {
  initials: readonly [string, string]
  items: NavItem[]
  music: Music
  musicTitle: string
  invitationPath?: string
}) {
  const { t } = useT()
  const [solid, setSolid] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const onScroll = () => setSolid(!!invitationPath || window.scrollY > window.innerHeight * 0.6)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [invitationPath])

  // The open menu covers the whole screen: the page behind it stays still.
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    const root = document.documentElement
    const before = root.style.overflow
    root.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      root.style.overflow = before
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  // On the invitation: glide to the section. The phone menu closes first and
  // gives the page its scrolling back before the glide starts.
  const go = (id: string) => (e: React.MouseEvent<HTMLAnchorElement>) => {
    track('nav_click', { section: id })
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    setOpen(false)
    document.documentElement.style.overflow = ''
    requestAnimationFrame(() => scrollToSection(id))
  }

  return (
    <header className={`site-header${solid ? ' is-solid' : ''}${open ? ' is-open' : ''}`}>
      {invitationPath ? (
        <Link className="hd-mono" to={`${invitationPath}#top`} viewTransition aria-label={`${initials[0]} & ${initials[1]}`}>
          <BrandLogo size={44} />
        </Link>
      ) : (
        <a className="hd-mono" href="#top" onClick={go('top')} aria-label={`${initials[0]} & ${initials[1]}`}>
          <BrandLogo size={44} />
        </a>
      )}

      <nav className="hd-nav" id="site-nav" aria-label={t('nav.label')}>
        <ul>
          {items.map((it) => (
            <li key={it.id}>
              {invitationPath ? (
                <Link
                  to={`${invitationPath}#${it.id}`}
                  viewTransition
                  onClick={() => {
                    track('nav_click', { section: it.id })
                    setOpen(false)
                  }}
                >
                  {t(it.label)}
                </Link>
              ) : (
                <a href={`#${it.id}`} onClick={go(it.id)}>
                  {t(it.label)}
                </a>
              )}
            </li>
          ))}
        </ul>
        <div className="hd-nav-lang">
          <LangSwitch tone="dark" />
        </div>
      </nav>

      <div className="hd-tools">
        {music.available && (
          <button
            type="button"
            className={`music-btn${music.playing ? ' is-playing' : ''}`}
            onClick={() => {
              track('music_toggle', { state: music.playing ? 'pause' : 'play' })
              music.toggle()
            }}
            aria-pressed={music.playing}
            aria-label={music.playing ? t('music.pause') : t('music.play')}
            title={t('music.now', { title: musicTitle })}
          >
            <span className="bars" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </span>
          </button>
        )}
        <span className="hd-lang">
          <LangSwitch tone="dark" />
        </span>
        <button
          type="button"
          className="hd-burger"
          aria-expanded={open}
          aria-controls="site-nav"
          aria-label={open ? t('nav.close') : t('nav.menu')}
          onClick={() => setOpen((o) => !o)}
        >
          <i />
          <i />
        </button>
      </div>
    </header>
  )
}
