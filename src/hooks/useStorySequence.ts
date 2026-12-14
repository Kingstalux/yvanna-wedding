import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useLayoutEffect, type RefObject } from 'react'

gsap.registerPlugin(ScrollTrigger)

/*
 * "Notre histoire", one chapter after another.
 *
 * Each chapter (`[data-chapter]`) is written in turn: its photo is uncovered,
 * the date is penned, the title appears, then the words ink in one by one
 * with a gold nib riding along (`[data-ink]` paragraphs of `.ink-w` words).
 *
 * The rules:
 *   • a chapter starts only once it has come into view AND the chapter
 *     before it has finished: two chapters are never written at once;
 *   • a chapter the visitor already scrolled past is written faster, so the
 *     story catches up with them;
 *   • once written, a chapter stays written: scrolling up hides nothing and
 *     nothing replays. The progress lives for the page load only, so a
 *     refresh tells the story again from the start.
 * Under reduced motion the chapters simply fade in, still one at a time.
 */

/** How many chapters have been fully written during this page load. */
let written = 0

export function useStorySequence(root: RefObject<HTMLElement | null>, deps: unknown[] = []) {
  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    const chapters = Array.from(el.querySelectorAll<HTMLElement>('[data-chapter]'))
    const ending = el.querySelector<HTMLElement>('[data-story-end]')
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const css = getComputedStyle(document.documentElement)
    const gold = css.getPropertyValue('--gold').trim() || '#c9a227'
    const ink = css.getPropertyValue('--ink').trim() || '#2a1740'

    const ready = new Set<number>()
    let running = false
    let current: gsap.core.Timeline | null = null

    const ctx = gsap.context(() => {
      // Hide what has not been written yet.
      chapters.forEach((ch, i) => {
        if (i < written) return
        if (reduce) {
          gsap.set(ch, { opacity: 0 })
          return
        }
        gsap.set(ch.querySelectorAll('[data-clip]'), { clipPath: 'inset(100% 0% 0% 0%)' })
        gsap.set(ch.querySelectorAll('[data-write]'), { clipPath: 'inset(-20% 100% -40% 0)' })
        gsap.set(ch.querySelectorAll('[data-reveal]'), { opacity: 0, y: 18 })
        gsap.set(ch.querySelectorAll('.ink-w'), { opacity: 0.12, color: gold })
      })
      if (ending && written < chapters.length) gsap.set(ending, { opacity: 0, scale: 0.9 })
    }, el)

    const build = (ch: HTMLElement): gsap.core.Timeline => {
      let made: gsap.core.Timeline | null = null
      ctx.add(() => {
        made = compose(ch)
      })
      return made!
    }

    const compose = (ch: HTMLElement) => {
        const tl = gsap.timeline({ paused: true })
        if (reduce) {
          tl.to(ch, { opacity: 1, duration: 0.5, ease: 'none' })
          return tl
        }
        const photo = ch.querySelector('[data-clip]')
        if (photo) {
          tl.to(photo, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.1, ease: 'power3.out' })
          const img = photo.querySelector('img')
          if (img) tl.fromTo(img, { scale: 1.12 }, { scale: 1, duration: 1.5, ease: 'power2.out' }, '<')
        }
        const date = ch.querySelector('[data-write]')
        if (date) tl.to(date, { clipPath: 'inset(-20% 0% -40% 0)', duration: 0.8, ease: 'power1.inOut' }, photo ? '-=0.9' : 0)
        const title = ch.querySelector('[data-reveal]')
        if (title) tl.to(title, { opacity: 1, y: 0, duration: 0.7, ease: 'power2.out' }, '-=0.3')

        ch.querySelectorAll<HTMLElement>('[data-ink]').forEach((para) => {
          const words = Array.from(para.querySelectorAll<HTMLElement>('.ink-w'))
          const nib = para.querySelector<HTMLElement>('.ink-nib')
          if (!words.length) return
          const each = 0.055
          const moveNib = (progress: number) => {
            if (!nib) return
            const active = progress > 0.001 && progress < 0.999
            nib.style.opacity = active ? '1' : '0'
            if (!active) return
            const i = Math.min(words.length - 1, Math.floor(progress * words.length))
            const w = words[i]
            const within = progress * words.length - i
            const x = w.offsetLeft + w.offsetWidth * within
            const y = w.offsetTop + w.offsetHeight * 0.78
            nib.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`
          }
          const proxy = { p: 0 }
          tl.add('para')
          tl.to(words, { opacity: 1, color: ink, duration: 0.35, ease: 'power1.out', stagger: each }, 'para')
          tl.to(proxy, { p: 1, duration: each * words.length + 0.35, ease: 'none', onUpdate: () => moveNib(proxy.p) }, 'para')
        })
        return tl
    }

    const pump = () => {
      if (running) return
      const i = written
      if (i >= chapters.length) {
        if (ending) ctx.add(() => gsap.to(ending, { opacity: 1, scale: 1, duration: 0.9, ease: 'power2.out' }))
        return
      }
      if (!ready.has(i)) return
      running = true
      const ch = chapters[i]
      const tl = build(ch)
      current = tl
      // Already scrolled past: catch up quickly.
      if (ch.getBoundingClientRect().bottom < window.innerHeight * 0.35) tl.timeScale(reduce ? 2 : 3)
      tl.eventCallback('onComplete', () => {
        written = Math.max(written, i + 1)
        running = false
        current = null
        pump()
      })
      tl.play()
    }

    const triggers = chapters.map((ch, i) =>
      ScrollTrigger.create({
        trigger: ch,
        start: 'top 78%',
        once: true,
        onEnter: () => {
          // Reaching a chapter also counts for every one above it.
          for (let j = 0; j <= i; j++) ready.add(j)
          pump()
        },
      }),
    )
    if (written >= chapters.length) pump()

    return () => {
      triggers.forEach((t) => t.kill())
      current?.kill()
      // Shows everything as it is in the page (fully, for written chapters);
      // the next run hides the unwritten ones again.
      ctx.revert()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [root, ...deps])
}
