/*
 * Audience measurement with Google Analytics 4, without cookies.
 *
 * - Only on the guest pages (/i/...), never in the studio or its preview,
 *   and only when VITE_GA_MEASUREMENT_ID is set.
 * - Consent Mode with every storage denied: Google receives cookieless pings
 *   and estimates the numbers. Nothing is stored on the guest's device.
 * - Nothing personal is sent: the invitation code in the address is replaced
 *   by "/invitation", and events carry only section ids, page names and the
 *   language — never a name, an answer or a message.
 */

type Params = Record<string, string | number | boolean>
type Gtag = (...args: unknown[]) => void
declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: Gtag
  }
}

const ID = import.meta.env.VITE_GA_MEASUREMENT_ID?.trim()

/** The page as Google sees it: the invitation code never leaves the site. */
export function analyticsPage(pathname: string): string | null {
  const m = /^\/i\/[^/]+(?:\/(cadeaux|rapa))?\/?$/.exec(pathname)
  if (!m) return null
  return m[1] ? `/invitation/${m[1]}` : '/invitation'
}

const TITLES: Record<string, string> = {
  '/invitation': 'Invitation',
  '/invitation/cadeaux': 'Cadeaux',
  '/invitation/rapa': 'Rapa',
}

let started = false

/** Whether measurement may run for this address (guest page, not a preview, id set). */
export function analyticsAllowed(id: string | undefined, pathname: string, search: string): boolean {
  return Boolean(id) && analyticsPage(pathname) !== null && !new URLSearchParams(search).has('preview')
}

/** Loads Google Analytics once (cookieless) and records the current page. */
export function startAnalytics(lang: string) {
  if (started || typeof window === 'undefined') return
  if (!analyticsAllowed(ID, location.pathname, location.search)) return
  started = true
  window.dataLayer = window.dataLayer ?? []
  window.gtag = function gtag() {
    // gtag.js expects the arguments object itself.
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments)
  }
  const gtag = window.gtag
  gtag('consent', 'default', {
    analytics_storage: 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  })
  gtag('js', new Date())
  gtag('set', pageFields(location.pathname))
  gtag('config', ID, {
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  })
  const script = document.createElement('script')
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ID!)}`
  document.head.appendChild(script)
  trackPage(lang)
}

function pageFields(pathname: string) {
  const page = analyticsPage(pathname) ?? '/invitation'
  return {
    page_location: `${location.origin}${page}`,
    page_path: page,
    page_title: TITLES[page] ?? 'Invitation',
    page_referrer: '',
  }
}

/** A page view for the current guest page (after moving to the gifts or the Rapa). */
export function trackPage(lang: string) {
  if (!started || !window.gtag) return
  const fields = pageFields(location.pathname)
  window.gtag('set', fields)
  window.gtag('event', 'page_view', { ...fields, lang })
}

/** On arriving on a guest page: starts measurement the first time, else records the page. */
export function enterPage(lang: string) {
  if (started) trackPage(lang)
  else startAnalytics(lang)
}

/** One interaction. Does nothing when measurement is off. */
export function track(event: string, params: Params = {}) {
  if (!started || !window.gtag) return
  window.gtag('event', event, params)
}
