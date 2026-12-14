import { useId } from 'react'

// An irregular, poured-wax outline around a circle.
function blobPath(): string {
  const pts: string[] = []
  const n = 72
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2
    const r =
      44.5 + 2.2 * Math.sin(t * 7 + 0.6) + 1.3 * Math.sin(t * 13 + 2.1) + 0.8 * Math.sin(t * 23)
    pts.push(`${(Math.cos(t) * r).toFixed(2)} ${(Math.sin(t) * r).toFixed(2)}`)
  }
  return `M${pts.join(' L')}Z`
}

const BLOB = blobPath()

// The crack that splits the seal when the envelope is opened.
const CRACK = [
  [3, -60],
  [2, -44],
  [-4, -30],
  [3, -18],
  [-3, -6],
  [5, 6],
  [-2, 18],
  [3, 31],
  [-3, 44],
  [1, 60],
]
const LEFT = [[-70, -60], ...CRACK, [-70, 60]].map((p) => p.join(',')).join(' ')
const RIGHT = [[70, -60], ...CRACK, [70, 60]].map((p) => p.join(',')).join(' ')

function SealArt({
  id,
  clip,
  initials,
}: {
  id: string
  clip: string
  initials: readonly [string, string]
}) {
  return (
    <svg viewBox="-50 -50 100 100" className="seal-art" aria-hidden="true">
      <defs>
        <radialGradient id={`${id}-wax`} cx="38%" cy="32%" r="75%">
          <stop offset="0" stopColor="var(--wax-light)" />
          <stop offset="0.45" stopColor="var(--wax)" />
          <stop offset="1" stopColor="var(--wax-deep)" />
        </radialGradient>
        <radialGradient id={`${id}-well`} cx="60%" cy="66%" r="70%">
          <stop offset="0" stopColor="var(--wax-light)" stopOpacity="0.55" />
          <stop offset="1" stopColor="var(--wax-deep)" stopOpacity="0.35" />
        </radialGradient>
        <clipPath id={`${id}-clip`}>
          <polygon points={clip} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id}-clip)`}>
        <path d={BLOB} fill={`url(#${id}-wax)`} />
        {/* the pressed well */}
        <circle r="31" fill={`url(#${id}-well)`} />
        <circle
          r="31"
          fill="none"
          stroke="#000"
          strokeOpacity="0.22"
          strokeWidth="2.2"
          transform="translate(-0.8 -0.8)"
        />
        <circle
          r="31"
          fill="none"
          stroke="#fff6dc"
          strokeOpacity="0.45"
          strokeWidth="1.2"
          transform="translate(0.9 0.9)"
        />
        <circle
          r="26"
          fill="none"
          stroke="#fff6dc"
          strokeOpacity="0.28"
          strokeWidth="0.6"
          strokeDasharray="1.2 2.4"
        />
        {/* embossed initials: a light and a dark pass offset by a hair */}
        <g
          fontFamily="'Cormorant Garamond', Georgia, serif"
          fontSize="25"
          fontWeight="500"
          textAnchor="middle"
        >
          <text x="0.8" y="9.6" fill="#fff4d6" fillOpacity="0.55">
            {initials[0]}
            <tspan fontStyle="italic" fontSize="17" dx="1" dy="-1">
              &amp;
            </tspan>
            <tspan dx="1" dy="1">
              {initials[1]}
            </tspan>
          </text>
          <text x="0" y="8.8" fill="var(--wax-deep)" fillOpacity="0.9">
            {initials[0]}
            <tspan fontStyle="italic" fontSize="17" dx="1" dy="-1">
              &amp;
            </tspan>
            <tspan dx="1" dy="1">
              {initials[1]}
            </tspan>
          </text>
        </g>
        {/* specular highlight */}
        <ellipse
          cx="-18"
          cy="-24"
          rx="12"
          ry="5"
          transform="rotate(-32 -18 -24)"
          fill="#fff"
          fillOpacity="0.18"
        />
      </g>
    </svg>
  )
}

/** The seal on the flap's tip, drawn as two halves that crack apart. */
export function WaxSeal({ initials }: { initials: readonly [string, string] }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  return (
    <div className="seal" aria-hidden="true">
      <div className="seal-half seal-left">
        <SealArt id={`${id}l`} clip={LEFT} initials={initials} />
      </div>
      <div className="seal-half seal-right">
        <SealArt id={`${id}r`} clip={RIGHT} initials={initials} />
      </div>
    </div>
  )
}
