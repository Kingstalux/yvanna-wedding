import { useEffect, useLayoutEffect } from 'react'
import { Link, Navigate } from 'react-router'
import { useT } from '../../i18n/LanguageProvider'
import { enterPage } from '../../lib/analytics'
import { useInvitation } from '../InvitationProvider'
import { Footer } from '../sections/Footer'
import { Header } from '../sections/Header'
import { Rapa } from '../sections/Rapa'
import { useSharedMusic } from '../sharedMusic'
import { useTheme } from '../useTheme'
import { navItems, visibleSections } from '../visibleSections'

/**
 * /i/:token/rapa — the wedding Rapa: photo, price and the order (with its
 * payment and proof). Reached from the dress code's traditional-wedding card.
 * It shares the invitation's layout, so the music keeps playing.
 */
export function RapaPage() {
  const { t, pick, lang } = useT()
  const { token, preview, content, invitation } = useInvitation()
  const music = useSharedMusic()
  const s = content.settings
  useTheme(s.theme)
  const sections = visibleSections(content, invitation, pick)
  const invitationPath = `/i/${encodeURIComponent(token)}${preview ? '?preview=1' : ''}`

  // Arriving: start at the top before the page is painted (so the page
  // transition shows it from the top), and record the visit.
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [])
  useEffect(() => {
    enterPage(lang)
    // Only on arrival, not on each language switch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    document.title = `Rapa · ${s.first_name} & ${s.second_name}`
  }, [s.first_name, s.second_name])

  // Not offered to this guest (switched off, or a Yaoundé-only invitation).
  if (!sections.rapa) return <Navigate to={invitationPath} replace />

  return (
    <div className="gifts-page rapa-page">
      <a className="skip-link" href="#main">
        {t('nav.skip')}
      </a>
      <Header
        initials={[s.first_name.charAt(0), s.second_name.charAt(0)]}
        items={navItems(sections)}
        music={music}
        musicTitle={s.music_title}
        invitationPath={invitationPath}
      />
      <main id="main" tabIndex={-1} className="rp-main">
        <Rapa
          back={
            <Link className="gp-back" to={`${invitationPath}#dress`} viewTransition>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M15 5 8 12l7 7" />
              </svg>
              {t('gifts.back')}
            </Link>
          }
        />
      </main>
      <Footer first={s.first_name} second={s.second_name} />
    </div>
  )
}
