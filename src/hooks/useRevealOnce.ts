import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useLayoutEffect, type RefObject } from 'react'

gsap.registerPlugin(ScrollTrigger)

/*
 * Entrance animations that play ONCE per page load, adapted from the
 * scroll-linked reading of Portfolio/demo-invite. Inside `root`:
 *   [data-reveal]       fades in with a small rise
 *   [data-write]        is written left to right, like a pen stroke
 *   [data-clip]         (images) is uncovered from the bottom edge
 *   [data-draw]         (an SVG with paths) draws its strokes
 *   [data-parallax="n"] drifts gently as it crosses the screen (decorative
 *                       only: it never hides anything)
 *
 * Once something has appeared it stays: scrolling back up neither hides nor
 * replays it. Re-renders and content refreshes don't replay it either: the
 * revealed elements are remembered for the life of the page, and a refresh
 * starts everything afresh. Under reduced motion everything is simply shown.
 */

/** Keys of everything already revealed during this page load. */
const revealed = new Set<string>()

/** A stable key for an element: its section, its kind and its position. */
function keyFor(el: Element, kind: string, root: Element): string {
  const section = el.closest('[id]')?.id ?? 'page'
  const all = Array.from(root.querySelectorAll(`[data-${kind}]`)).filter(
    (other) => (other.closest('[id]')?.id ?? 'page') === section,
  )
  return `${section}:${kind}:${all.indexOf(el)}`
}

type Kind = 'reveal' | 'write' | 'clip' | 'draw'

const FROM: Record<Kind, (el: Element) => gsap.TweenVars> = {
  reveal: () => ({ opacity: 0, y: 26 }),
  write: () => ({ clipPath: 'inset(-20% 100% -40% 0)' }),
  clip: () => ({ clipPath: 'inset(100% 0% 0% 0%)' }),
  draw: () => ({}),
}
const TO: Record<Kind, gsap.TweenVars> = {
  reveal: { opacity: 1, y: 0, duration: 0.9, ease: 'power2.out' },
  write: { clipPath: 'inset(-20% 0% -40% 0)', duration: 1.3, ease: 'power1.inOut' },
  clip: { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.2, ease: 'power3.out' },
  draw: {},
}
const START: Record<Kind, string> = {
  reveal: 'top 90%',
  write: 'top 88%',
  clip: 'top 90%',
  draw: 'top 90%',
}

export function useRevealOnce(root: RefObject<HTMLElement | null>, deps: unknown[] = []) {
  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    const mm = gsap.matchMedia()

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      ;(['reveal', 'write', 'clip', 'draw'] as Kind[]).forEach((kind) => {
        el.querySelectorAll<HTMLElement>(`[data-${kind}]`).forEach((item) => {
          // The love story runs its own sequence (useStorySequence).
          if (item.closest('[data-chapter], [data-story-end]')) return
          const key = keyFor(item, kind, el)
          if (revealed.has(key)) return
          // Remembered as soon as it starts: if the page re-renders mid-way,
          // the cleanup shows it in full and it is not hidden again.
          const done = () => revealed.add(key)

          if (kind === 'draw') {
            const paths = item.querySelectorAll<SVGPathElement>('path')
            paths.forEach((p) => {
              const len = p.getTotalLength()
              gsap.set(p, { strokeDasharray: len, strokeDashoffset: len })
            })
            ScrollTrigger.create({
              trigger: item,
              start: START.draw,
              once: true,
              onEnter: () => {
                done()
                gsap.to(paths, { strokeDashoffset: 0, duration: 1.6, ease: 'power1.inOut', stagger: 0.12 })
              },
            })
            return
          }

          gsap.set(item, FROM[kind](item))
          ScrollTrigger.create({
            trigger: item,
            start: START[kind],
            once: true,
            onEnter: () => {
              done()
              gsap.to(item, TO[kind])
              if (kind === 'clip') {
                const img = item.querySelector('img')
                if (img) gsap.fromTo(img, { scale: 1.12 }, { scale: 1, duration: 1.6, ease: 'power2.out' })
              }
            },
          })
        })
      })

      // Decorative drift: follows the scroll both ways, but only moves things.
      el.querySelectorAll<HTMLElement>('[data-parallax]').forEach((item) => {
        const amount = Number(item.dataset.parallax) || 6
        gsap.fromTo(
          item,
          { yPercent: amount },
          {
            yPercent: -amount,
            ease: 'none',
            scrollTrigger: { trigger: item, start: 'top bottom', end: 'bottom top', scrub: 0.4 },
          },
        )
      })
    })

    // Images, fonts and late sections change the page height: re-measure.
    let raf = 0
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => ScrollTrigger.refresh())
    })
    ro.observe(el)
    document.fonts?.ready.then(() => ScrollTrigger.refresh())

    return () => {
      ro.disconnect()
      cancelAnimationFrame(raf)
      // Reverting would show the "from" state again for anything mid-way;
      // finished items are remembered above and are not touched again.
      mm.revert()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [root, ...deps])
}
