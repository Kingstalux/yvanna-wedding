import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react'

/**
 * A light carousel on native scroll-snap: swipe works everywhere for free,
 * buttons and arrow keys scroll to the neighbour, and the current slide is
 * read from the scroll position. Used by the gallery and the guest book.
 */
export function useCarousel(count: number) {
  const track = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)

  const slides = () => Array.from(track.current?.children ?? []) as HTMLElement[]

  const goTo = useCallback((i: number) => {
    const el = track.current
    if (!el) return
    const items = Array.from(el.children) as HTMLElement[]
    const n = items.length
    if (!n) return
    const target = items[((i % n) + n) % n]
    const left = target.offsetLeft - (el.clientWidth - target.clientWidth) / 2
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollTo({ left, behavior: reduce ? 'auto' : 'smooth' })
  }, [])

  useEffect(() => {
    const el = track.current
    if (!el) return
    let raf = 0
    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const centre = el.scrollLeft + el.clientWidth / 2
        let best = 0
        let bestDist = Infinity
        slides().forEach((s, i) => {
          const d = Math.abs(s.offsetLeft + s.clientWidth / 2 - centre)
          if (d < bestDist) {
            bestDist = d
            best = i
          }
        })
        setIndex(best)
      })
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => {
      el.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(raf)
    }
  }, [count])

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      goTo(index + 1)
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      goTo(index - 1)
    }
  }

  return { track, index, goTo, onKeyDown }
}
