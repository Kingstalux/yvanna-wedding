import { gsap } from 'gsap'
import { ScrollToPlugin } from 'gsap/ScrollToPlugin'
import { fillNow } from './useFillIn'

gsap.registerPlugin(ScrollToPlugin)

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Glides to a section of the invitation (instead of jumping), then puts its
 * id in the address and moves keyboard focus there. Instant under reduced
 * motion. Returns false when the section isn't on the page.
 */
export function scrollToSection(id: string): boolean {
  const el = document.getElementById(id)
  if (!el) return false
  fillNow(el)
  const top = Math.max(0, el.getBoundingClientRect().top + window.scrollY)
  const done = () => {
    history.replaceState(history.state, '', `${location.pathname}${location.search}#${id}`)
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1')
    el.focus({ preventScroll: true })
  }
  gsap.killTweensOf(window)
  if (reduced()) {
    window.scrollTo(0, top)
    done()
    return true
  }
  const distance = Math.abs(top - window.scrollY)
  gsap.to(window, {
    duration: Math.min(1.3, Math.max(0.6, 0.5 + distance / 7000)),
    ease: 'power2.inOut',
    scrollTo: { y: top, autoKill: true },
    onComplete: done,
  })
  return true
}

/** Puts a section at the top straight away (arriving back from another page). */
export function jumpToSection(id: string) {
  const el = document.getElementById(id)
  if (!el) return
  fillNow(el)
  window.scrollTo(0, Math.max(0, el.getBoundingClientRect().top + window.scrollY))
}
