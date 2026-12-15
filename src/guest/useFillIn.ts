import { useEffect, type RefObject } from 'react'

/*
 * The "fill-in" of the invitation (adapted from Portfolio/wedding's
 * useReveal; styles in sections.css under "Fill-in").
 *
 * Every section of <main> below the screen waits as "pending": ivory, its
 * content hidden. When it scrolls into view it becomes "in": the colour
 * fills in and the content rises. It plays once per section. Sections
 * already on screen, the hero, the story (it runs its own sequence), and
 * browsers without IntersectionObserver or with reduced motion show the
 * final look straight away.
 */

const SKIP = '#top, [data-sequence]'

/** Marks a section as filled at once (used before jumping to it). */
export function fillNow(el: Element | null) {
  if (el instanceof HTMLElement && el.dataset.fill) el.dataset.fill = 'in'
}

export function useFillIn(root: RefObject<HTMLElement | null>, enabled: boolean, deps: unknown[] = []) {
  useEffect(() => {
    const main = root.current?.querySelector('main')
    if (!enabled || !main || !('IntersectionObserver' in window)) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          ;(entry.target as HTMLElement).dataset.fill = 'in'
          observer.unobserve(entry.target)
        }
      },
      // Fires once the section's top is 12% above the bottom of the screen,
      // the same for short and very tall sections.
      { rootMargin: '0px 0px -12% 0px' },
    )

    for (const section of main.querySelectorAll<HTMLElement>(':scope > section')) {
      if (section.matches(SKIP) || section.dataset.fill === 'in') continue
      const box = section.getBoundingClientRect()
      if (box.top < window.innerHeight && box.bottom > 0) {
        section.dataset.fill = 'in'
      } else {
        section.dataset.fill = 'pending'
        observer.observe(section)
      }
    }
    return () => observer.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [root, enabled, ...deps])
}
