import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Outlet, useLocation, useParams, useSearchParams } from 'react-router'
import { useRevealOnce } from '../../hooks/useRevealOnce'
import { enterPage, track } from '../../lib/analytics'
import { useT } from '../../i18n/LanguageProvider'
import { InvitationProvider, useInvitation, useInvitationState } from '../InvitationProvider'
import { EnvelopeCover } from '../stage/EnvelopeCover'
import { CountdownSection } from '../sections/CountdownSection'
import { DressCode } from '../sections/DressCode'
import { Footer } from '../sections/Footer'
import { Gallery } from '../sections/Gallery'
import { Gifts } from '../sections/Gifts'
import { GuestBook } from '../sections/GuestBook'
import { Header } from '../sections/Header'
import { Hero } from '../sections/Hero'
import { Intro } from '../sections/Intro'
import { Letter } from '../sections/Letter'
import { MyTable } from '../sections/MyTable'
import { Programme } from '../sections/Programme'
import { Rsvp } from '../sections/Rsvp'
import { Story } from '../sections/Story'
import { MusicContext, useSharedMusic } from '../sharedMusic'
import { jumpToSection } from '../scrollToSection'
import { useFillIn } from '../useFillIn'
import { useMusic } from '../useMusic'
import { useSectionViews } from '../useSectionViews'
import { useTheme } from '../useTheme'
import { navItems, visibleSections } from '../visibleSections'
import { countdownLine, dayFacts, weddingDates } from '../weddingFacts'
import { formatFullDay } from '../../lib/time'
import { LoadErrorScreen, LoadingScreen } from './StateScreens'
import { PersonalPage } from './PersonalPage'
import '../sections/sections.css'


/**
 * /i/:token — loads the guest's invitation once; its pages (the invitation
 * itself, and /cadeaux for the gift list) share it.
 */
export function InvitationLayout() {
  const { token = '' } = useParams()
  const [params] = useSearchParams()
  return (
    <InvitationProvider token={token} preview={params.get('preview') === '1'}>
      <InvitationGate />
    </InvitationProvider>
  )
}

function InvitationGate() {
  const state = useInvitationState()
  if (state.status === 'loading') return <LoadingScreen />
  if (state.status === 'invalid') return <PersonalPage />
  if (state.status === 'error') return <LoadErrorScreen onRetry={state.retry} />
  return <InvitationShell />
}

/** What the invitation's pages share: the song keeps playing between them. */
function InvitationShell() {
  const { content } = useInvitation()
  const music = useMusic(content.settings.music_url)
  return (
    <MusicContext.Provider value={music}>
      <Outlet />
    </MusicContext.Provider>
  )
}

/** The invitation: the cover, then the page. */
export function InvitationPage() {
  const { t, pick, lang } = useT()
  const { token, content, invitation } = useInvitation()
  const s = content.settings
  const music = useSharedMusic()
  const { hash } = useLocation()
  useTheme(s.theme)
  const openedKey = `opened:${token}`
  const [coverUp, setCoverUp] = useState(() => {
    try {
      return sessionStorage.getItem(openedKey) !== '1'
    } catch {
      return true
    }
  })
  const page = useRef<HTMLDivElement>(null)

  useEffect(() => {
    document.title = t('meta.title', { first: s.first_name, second: s.second_name })
  }, [t, s.first_name, s.second_name])

  const sections = visibleSections(content, invitation, pick)
  const showRapa = sections.rapa

  // Entrance animations, once per page load (re-scanned when content changes).
  useRevealOnce(page, [lang, coverUp, content, invitation.rsvp])
  // Sections below the screen fill in as they arrive; each one seen is measured.
  useFillIn(page, !coverUp, [content, invitation.rsvp])
  useSectionViews(page, !coverUp, [content, invitation.rsvp])

  // Audience measurement (cookieless): arriving with the envelope already
  // open (back from another page, or a reload). Opening it is handled below.
  useEffect(() => {
    if (!coverUp) enterPage(lang)
    // Only on arrival, not on each language switch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const nav = navItems(sections)
  const yaounde = dayFacts(content.events, 'yaounde', lang, pick)

  // Back from the gift or Rapa page with a #section: stand there before the
  // page is painted, so the transition fades straight into the right place.
  useLayoutEffect(() => {
    if (coverUp || !hash) return
    jumpToSection(decodeURIComponent(hash.slice(1)))
  }, [coverUp, hash])

  const initials = [s.first_name.charAt(0), s.second_name.charAt(0)] as const

  return (
    <>
      <a className="skip-link" href="#main">
        {t('nav.skip')}
      </a>
      {coverUp && (
        <EnvelopeCover
          first={s.first_name}
          second={s.second_name}
          guestName={invitation.name}
          onOpen={music.start}
          onOpened={() => {
            try {
              sessionStorage.setItem(openedKey, '1')
            } catch {
              // Not remembered: the cover shows again next time.
            }
            setCoverUp(false)
            window.scrollTo(0, 0)
            enterPage(lang)
            track('invitation_open')
          }}
        />
      )}
      <div className="invitation" ref={page} aria-hidden={coverUp || undefined} inert={coverUp || undefined}>
        <Header initials={initials} items={nav} music={music} musicTitle={s.music_title} />
        <main id="main" tabIndex={-1}>
          <Hero
            first={s.first_name}
            second={s.second_name}
            guestName={invitation.name}
            photo={s.hero_url}
            mobilePhoto={s.hero_mobile_url}
            dates={weddingDates(content.events, s.countdown_at, lang)}
          />
          <CountdownSection target={s.countdown_at} line={countdownLine(content.events, s.countdown_at, lang)} />
          {sections.intro && (
            <Intro first={s.first_name} second={s.second_name} text={pick(s.intro_fr, s.intro_en)} photos={content.introPhotos} />
          )}
          {sections.story && <Story chapters={content.story} />}
          {sections.programme && <Programme events={content.events} />}
          {sections.gallery && <Gallery photos={content.gallery} />}
          {sections.letter && (
            <Letter text={pick(s.letter_fr, s.letter_en)} first={s.first_name} second={s.second_name} />
          )}
          {sections.gifts && <Gifts />}
          {sections.dress && (
            <DressCode settings={s} events={content.events} showRapa={showRapa} />
          )}
          {sections.table && <MyTable table={invitation.table} showMates={s.show_tablemates} evening={yaounde ? formatFullDay(yaounde.last.starts_at, lang) : null} />}
          {sections.rsvp && <Rsvp deadline={s.rsvp_deadline} />}
          {sections.wishes && <GuestBook />}
        </main>
        <Footer first={s.first_name} second={s.second_name} />
      </div>
    </>
  )
}
