import { useEffect, useLayoutEffect, useState } from 'react'
import { Link } from 'react-router'
import { useT } from '../../i18n/LanguageProvider'
import { enterPage, track } from '../../lib/analytics'
import { useInvitation } from '../InvitationProvider'
import { CornerSprig } from '../ornaments/Botanical'
import { SectionHead } from '../sections/common'
import { DonationDialog } from '../sections/DonationDialog'
import { Footer } from '../sections/Footer'
import { GiftList } from '../sections/GiftList'
import { Header } from '../sections/Header'
import { payWays } from '../sections/payAccounts'
import { useSharedMusic } from '../sharedMusic'
import { useTheme } from '../useTheme'
import { navItems, visibleSections } from '../visibleSections'

/** /i/:token/cadeaux — the full gift list, with the donation option. */
export function GiftsPage() {
  const { t, pick, lang } = useT()
  const { token, preview, content, invitation } = useInvitation()
  const music = useSharedMusic()
  const s = content.settings
  useTheme(s.theme)
  const [donating, setDonating] = useState(false)
  const canDonate = s.show_donation && payWays(s).some((w) => w.provider)
  const invitationPath = `/i/${encodeURIComponent(token)}${preview ? '?preview=1' : ''}`
  const back = `${invitationPath}#gifts`
  const nav = navItems(visibleSections(content, invitation, pick))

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
    document.title = `${t('nav.gifts')} · ${s.first_name} & ${s.second_name}`
  }, [t, s.first_name, s.second_name])

  return (
    <div className="gifts-page">
      <a className="skip-link" href="#main">
        {t('nav.skip')}
      </a>
      <Header
        initials={[s.first_name.charAt(0), s.second_name.charAt(0)]}
        items={nav}
        music={music}
        musicTitle={s.music_title}
        invitationPath={invitationPath}
      />
      <main id="main" tabIndex={-1} className="section band band-night on-dark gp-main">
        <CornerSprig className="gp-corner tl" />
        <div className="container">
          <Link className="gp-back" to={back} viewTransition>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15 5 8 12l7 7" />
            </svg>
            {t('gifts.back')}
          </Link>
          <SectionHead id="gp-title" eyebrow="gifts.eyebrow" title="gifts.title" lede="gifts.lede" />
          {s.show_gifts ? (
            <>
              {canDonate && (
                <div className="gp-money">
                  <div>
                    <p className="gp-money-title">{t('gifts.moneyTitle')}</p>
                    <p className="gp-money-text">{t('gifts.moneyText')}</p>
                  </div>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      track('donation_start')
                      setDonating(true)
                    }}
                  >
                    {t('gifts.donate')}
                  </button>
                </div>
              )}
              <GiftList />
            </>
          ) : (
            <p className="center lede">{t('gifts.empty')}</p>
          )}
        </div>
      </main>
      <Footer first={s.first_name} second={s.second_name} />
      {donating && <DonationDialog onClose={() => setDonating(false)} />}
    </div>
  )
}
