import { useEffect, useRef } from 'react'
import { useT } from '../../i18n/LanguageProvider'
import type { GalleryPhoto } from '../types'

/**
 * Full-screen viewer on a native <dialog> (focus stays inside, Escape closes).
 * Arrow keys, buttons, or a horizontal swipe move between photos.
 */
export function Lightbox({
  photos,
  index,
  onIndex,
  onClose,
}: {
  photos: GalleryPhoto[]
  index: number
  onIndex: (i: number) => void
  onClose: () => void
}) {
  const { t, pick } = useT()
  const ref = useRef<HTMLDialogElement>(null)
  const start = useRef<{ x: number; y: number } | null>(null)
  const n = photos.length
  const photo = photos[index]
  const go = (d: number) => onIndex((index + d + n) % n)

  useEffect(() => {
    const dlg = ref.current
    if (dlg && !dlg.open) dlg.showModal()
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(1)
      if (e.key === 'ArrowLeft') go(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // Preload the neighbours so swiping feels instant.
  useEffect(() => {
    for (const d of [1, -1]) {
      const img = new Image()
      img.src = photos[(index + d + n) % n].url
    }
  }, [index, n, photos])

  const caption = pick(photo.caption_fr, photo.caption_en)

  return (
    <dialog
      ref={ref}
      className="lightbox"
      aria-label={t('lightbox.label', { n: index + 1, total: n })}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
      onPointerDown={(e) => (start.current = { x: e.clientX, y: e.clientY })}
      onPointerUp={(e) => {
        const s = start.current
        start.current = null
        if (!s) return
        const dx = e.clientX - s.x
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.clientY - s.y)) go(dx < 0 ? 1 : -1)
      }}
    >
      <figure className="lb-figure">
        <img key={photo.id} src={photo.url} alt={caption} draggable={false} />
        <figcaption>
          {caption && <span>{caption}</span>}
          <span className="lb-count">
            {index + 1} / {n}
          </span>
        </figcaption>
      </figure>
      {n > 1 && (
        <>
          <button type="button" className="lb-nav lb-prev" onClick={() => go(-1)} aria-label={t('lightbox.prev')}>
            ‹
          </button>
          <button type="button" className="lb-nav lb-next" onClick={() => go(1)} aria-label={t('lightbox.next')}>
            ›
          </button>
        </>
      )}
      <button type="button" className="lb-close" onClick={() => ref.current?.close()} aria-label={t('lightbox.close')}>
        ×
      </button>
    </dialog>
  )
}
