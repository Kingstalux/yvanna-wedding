/*
 * Hand-drawn style botanical line art, drawn in gold hairlines.
 * Everything is decorative, so every SVG is aria-hidden.
 */

const LEAF = 'M0 0 C3.5 -4.6 10 -6 15 -1.2 C10.5 3.6 4 3.8 0 0Z'

// Leaves along a gently curving stem: [x, y, angle, scale]
const SPRIG_LEAVES: [number, number, number, number][] = [
  [14, 21.5, -150, 0.8],
  [22, 20.6, 152, 0.85],
  [34, 19.6, -38, 0.95],
  [42, 20.2, 36, 0.95],
  [56, 18.8, -34, 1.05],
  [64, 19.6, 34, 1.05],
  [79, 18.6, -30, 1.1],
  [87, 19.8, 30, 1.1],
  [102, 19.8, -26, 1],
  [109, 21.2, 28, 0.95],
]

const BERRIES: [number, number][] = [
  [48, 13],
  [72, 25.5],
  [96, 13.5],
]

export function Sprig({ className, flip = false }: { className?: string; flip?: boolean }) {
  return (
    <svg
      className={className}
      viewBox="0 0 128 40"
      width="128"
      height="40"
      fill="none"
      aria-hidden="true"
      style={flip ? { transform: 'scaleX(-1)' } : undefined}
    >
      <g stroke="currentColor" strokeWidth="0.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 22 C 30 20, 58 18, 84 19 S 116 21, 124 20" />
        <path d="M48 19 Q 48.5 15.5 48 13.6" />
        <path d="M72 19.2 Q 72.6 23 72 25" />
        <path d="M96 19.6 Q 96.4 16 96 14" />
        {SPRIG_LEAVES.map(([x, y, a, s], i) => (
          <path
            key={i}
            d={LEAF}
            transform={`translate(${x} ${y}) rotate(${a}) scale(${s})`}
            fill="currentColor"
            fillOpacity="0.12"
          />
        ))}
      </g>
      {BERRIES.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="1.6" fill="currentColor" fillOpacity="0.75" />
      ))}
    </svg>
  )
}

/** A small five-petal blossom. */
export function Blossom({ size = 22, className }: { size?: number; className?: string }) {
  return (
    <svg
      className={className}
      viewBox="-12 -12 24 24"
      width={size}
      height={size}
      aria-hidden="true"
    >
      <g fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="0.7">
        {[0, 72, 144, 216, 288].map((a) => (
          <path
            key={a}
            d="M0 -1.5 C -3.6 -5 -3 -10 0 -10.6 C 3 -10 3.6 -5 0 -1.5Z"
            transform={`rotate(${a})`}
          />
        ))}
      </g>
      <circle r="1.9" fill="currentColor" />
    </svg>
  )
}

/** Sprig · blossom · sprig, used between sections. */
export function Divider({ className = 'divider' }: { className?: string }) {
  return (
    <div className={className} aria-hidden="true">
      <Sprig flip />
      <Blossom className="divider-blossom" />
      <Sprig />
    </div>
  )
}

/** A quarter-arc branch that frames a corner of the invitation card. */
export function CornerSprig({ className }: { className?: string }) {
  // Points along the arc (centre at the corner) with leaves on both sides.
  const leaves: [number, number, number, number][] = []
  for (let i = 0; i < 9; i++) {
    const t = 0.08 + i * 0.105
    const a = (Math.PI / 2) * t
    const x = 12 + Math.cos(a) * 74
    const y = 12 + Math.sin(a) * 74
    const tangent = (a * 180) / Math.PI + 90
    const s = 0.75 + 0.35 * Math.sin(Math.PI * t)
    leaves.push([x, y, tangent - 140, s], [x, y, tangent + 140 - 180, s * 0.9])
  }
  return (
    <svg className={className} viewBox="0 0 120 120" fill="none" aria-hidden="true">
      <g stroke="currentColor" strokeWidth="0.8" strokeLinecap="round">
        <path d="M86 12 A74 74 0 0 1 12 86" />
        {leaves.map(([x, y, a, s], i) => (
          <path
            key={i}
            d={LEAF}
            transform={`translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${a.toFixed(1)}) scale(${s.toFixed(2)})`}
            fill="currentColor"
            fillOpacity="0.12"
          />
        ))}
      </g>
      <circle cx="86" cy="12" r="1.7" fill="currentColor" fillOpacity="0.8" />
      <circle cx="12" cy="86" r="1.7" fill="currentColor" fillOpacity="0.8" />
      <g transform="translate(64.3 64.3) scale(0.62)">
        <g fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="1.1">
          {[0, 72, 144, 216, 288].map((r) => (
            <path
              key={r}
              d="M0 -1.5 C -3.6 -5 -3 -10 0 -10.6 C 3 -10 3.6 -5 0 -1.5Z"
              transform={`rotate(${r})`}
            />
          ))}
        </g>
        <circle r="1.9" fill="currentColor" />
      </g>
    </svg>
  )
}

/** Initials separated by a fine gold rule. */
export function Monogram({
  initials,
  className,
}: {
  initials: readonly [string, string]
  className?: string
}) {
  return (
    <div className={className} aria-hidden="true">
      <span>{initials[0]}</span>
      <i />
      <span>{initials[1]}</span>
    </div>
  )
}
