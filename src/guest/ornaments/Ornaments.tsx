import { BrandLogo } from './BrandLogo'
/*
 * Gold line ornaments for the invitation. All decorative (aria-hidden).
 * The Botanical set (sprigs, blossom, corner) comes from Portfolio/demo-invite.
 */

/** A calligraphic flourish; with `draw` it is stroked in as it scrolls in. */
export function Flourish({ className, draw = false }: { className?: string; draw?: boolean }) {
  return (
    <svg
      className={className ?? 'flourish'}
      viewBox="0 0 240 28"
      fill="none"
      aria-hidden="true"
      data-draw={draw ? '' : undefined}
    >
      <g stroke="currentColor" strokeWidth="0.9" strokeLinecap="round">
        <path d="M4 14 C 40 14, 62 3, 86 9 C 100 13, 104 22, 114 18 C 120 15, 116 8, 110 11" />
        <path d="M236 14 C 200 14, 178 3, 154 9 C 140 13, 136 22, 126 18 C 120 15, 124 8, 130 11" />
      </g>
      <path d="M120 7 L124 14 L120 21 L116 14 Z" fill="currentColor" />
      <circle cx="4" cy="14" r="1.4" fill="currentColor" />
      <circle cx="236" cy="14" r="1.4" fill="currentColor" />
    </svg>
  )
}

/** A thin rule with a lozenge at its centre. */
export function Rule({ className }: { className?: string }) {
  return (
    <span className={`rule ${className ?? ''}`} aria-hidden="true">
      <i />
      <b />
      <i />
    </span>
  )
}

/** A faceted gem outline, for the tables (named after gemstones). */
export function Gem({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 52" fill="none" aria-hidden="true">
      <g stroke="currentColor" strokeWidth="1" strokeLinejoin="round">
        <path d="M14 2 H50 L62 17 L32 50 L2 17 Z" fill="currentColor" fillOpacity="0.08" />
        <path d="M2 17 H62" />
        <path d="M14 2 L22 17 L32 2 L42 17 L50 2" />
        <path d="M22 17 L32 50 L42 17" />
      </g>
    </svg>
  )
}

/** The couple's logo in a gold frame: stands in for photos not added yet. */
export function PhotoPlaceholder({
  label,
  tone = 'purple',
}: {
  label?: string
  tone?: 'purple' | 'ivory'
}) {
  return (
    <div className={`ph ph-${tone}`} role="img" aria-label={label}>
      <span className="ph-frame" aria-hidden="true" />
      <BrandLogo size={110} className="ph-mono" lazy />
      {label && (
        <span className="ph-label" aria-hidden="true">
          {label}
        </span>
      )}
    </div>
  )
}
