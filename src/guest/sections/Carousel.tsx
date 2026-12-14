import type { ReactNode } from 'react'

/** Previous / next buttons around a counter, for useCarousel(). */
export function CarouselArrows({
  onPrev,
  onNext,
  prevLabel,
  nextLabel,
  children,
}: {
  onPrev: () => void
  onNext: () => void
  prevLabel: string
  nextLabel: string
  children?: ReactNode
}) {
  return (
    <div className="car-controls">
      <button type="button" className="car-arrow" onClick={onPrev} aria-label={prevLabel}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M15 5 8 12l7 7" />
        </svg>
      </button>
      {children}
      <button type="button" className="car-arrow" onClick={onNext} aria-label={nextLabel}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m9 5 7 7-7 7" />
        </svg>
      </button>
    </div>
  )
}
