import { useEffect, type RefObject } from 'react'
import { track } from '../lib/analytics'

/**
 * Audience measurement: one "section_view" per section and visit, once at
 * least 40% of the section (or 40% of the screen, for tall ones) is visible.
 */
export function useSectionViews(root: RefObject<HTMLElement | null>, enabled: boolean, deps: unknown[] = []) {
  useEffect(() => {
    const main = root.current?.querySelector('main')
    if (!enabled || !main || !('IntersectionObserver' in window)) return
    const seen = new Set<string>()
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = (entry.target as HTMLElement).id
          if (!id || seen.has(id) || !entry.isIntersecting) continue
          const enough = entry.intersectionRatio >= 0.4 || entry.intersectionRect.height >= window.innerHeight * 0.4
          if (!enough) continue
          seen.add(id)
          track('section_view', { section: id })
          observer.unobserve(entry.target)
        }
      },
      { threshold: [0, 0.2, 0.4, 0.6, 0.8, 1] },
    )
    main.querySelectorAll<HTMLElement>(':scope > section[id]').forEach((s) => observer.observe(s))
    return () => observer.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [root, enabled, ...deps])
}
