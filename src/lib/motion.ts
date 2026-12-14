/*
 * Pure maths for the envelope scene: easing, segments, smooth splines and the
 * layout geometry. No DOM here, so it is unit-testable.
 */

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)

/** Progress of `p` through the window [a, b], 0..1. */
export const seg = (p: number, a: number, b: number) => clamp01((p - a) / (b - a))

export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
export const easeOut = (t: number) => 1 - (1 - t) ** 3
export const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2

export type Key = readonly [at: number, value: number]

/**
 * Monotone cubic (Fritsch–Carlson) interpolation through keyframes, flat at
 * both ends. Velocity stays continuous across keys, so overlapping stages
 * blend into one motion instead of jerking at every hand-over, and values
 * never overshoot a key (no wobble past the final resting position).
 */
export function spline(keys: readonly Key[]): (p: number) => number {
  const n = keys.length
  const x = keys.map((k) => k[0])
  const y = keys.map((k) => k[1])
  if (n === 1) return () => y[0]
  const d: number[] = []
  for (let i = 0; i < n - 1; i++) d.push((y[i + 1] - y[i]) / (x[i + 1] - x[i]))
  const m: number[] = new Array(n).fill(0)
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] > 0) {
      // weighted harmonic mean keeps the curve monotone between keys
      const w1 = 2 * (x[i + 1] - x[i]) + (x[i] - x[i - 1])
      const w2 = x[i + 1] - x[i] + 2 * (x[i] - x[i - 1])
      m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i])
    }
  }
  return (p: number) => {
    if (p <= x[0]) return y[0]
    if (p >= x[n - 1]) return y[n - 1]
    let i = 0
    while (p > x[i + 1]) i++
    const h = x[i + 1] - x[i]
    const t = (p - x[i]) / h
    const t2 = t * t
    const t3 = t2 * t
    return (
      (2 * t3 - 3 * t2 + 1) * y[i] +
      (t3 - 2 * t2 + t) * h * m[i] +
      (-2 * t3 + 3 * t2) * y[i + 1] +
      (t3 - t2) * h * m[i + 1]
    )
  }
}

/* ------------------------------------------------------------------ */
/* Geometry                                                            */
/* ------------------------------------------------------------------ */

export interface Geometry {
  vw: number
  vh: number
  /** Card width when read (= the long sheet's width). Even, in px. */
  W: number
  /** Card height when unfolded. Even, in px. */
  H: number
  /** Folded height (H / 2). */
  half: number
  envW: number
  envH: number
  /** Scale of the card while it sits inside the envelope. */
  s0: number
  /** On-screen height of the folded card inside the envelope. */
  fold0: number
  /** Final card top. */
  yF: number
  envY0: number
  envY1: number
  letterY0: number
  letterY1: number
  yMid: number
  /** How far the finished card hangs below the viewport; the sheet starts there. */
  overflow: number
}

/** Card proportions: a 1 : 1.42 invitation, folded once across the middle. */
const CARD_RATIO = 1.42
/** The folded card fills this share of the envelope's width and height. */
const FILL_W = 0.9
const FILL_H = 0.86

export function computeGeometry(vw: number, vh: number): Geometry {
  const narrow = vw < 768
  const W = 2 * Math.round(Math.min(vw * (narrow ? 0.94 : 0.92), 760) / 2)
  const yF = Math.round(vh * (narrow ? 0.05 : 0.06))
  // Tall enough to keep its proportions, and always reaching the bottom of the
  // screen so the long sheet below can continue it without a gap.
  let H = Math.max(Math.round(W * CARD_RATIO), vh - yF)
  if (H % 2) H++
  const half = H / 2

  // The envelope is shaped around the folded card (landscape on computers,
  // squarer on phones), never flatter than 1.5 : 1.
  const ratio = Math.max((FILL_W * half) / (FILL_H * W), 1 / 1.5) // envH / envW
  const envW = Math.round(Math.min(vw * (narrow ? 0.86 : 0.8), 540, (vh * 0.58) / ratio))
  const envH = Math.round(envW * ratio)
  const s0 = (envW * FILL_W) / W
  const fold0 = s0 * half

  const envY0 = Math.round((vh - envH) / 2 + vh * 0.025)
  const letterY0 = envY0 + Math.round(envH * 0.06)
  // When the card clears the envelope its middle sits a little above centre…
  const letterY1 = Math.round(vh * 0.41 - fold0 / 2)
  // …and the envelope has slid down just enough to let it go.
  const envY1 = Math.round(letterY1 + fold0 + 14)
  // Centred while still folded, but never dipping back down after the pull.
  const yMid = Math.round(Math.max(yF, Math.min((vh - half) / 2, letterY1)))

  return {
    vw,
    vh,
    W,
    H,
    half,
    envW,
    envH,
    s0,
    fold0,
    yF,
    envY0,
    envY1,
    letterY0,
    letterY1,
    yMid,
    overflow: Math.max(0, yF + H - vh),
  }
}

/* ------------------------------------------------------------------ */
/* Choreography                                                        */
/* ------------------------------------------------------------------ */

/** Scene progress at which the card is fully out and moves in front of the envelope. */
export const LETTER_OUT_AT = 0.48

export interface SceneState {
  hint: number
  float: number
  seal: number
  flap: number // degrees
  flapShadow: number
  envY: number
  envScale: number
  envOpacity: number
  letterY: number
  letterScale: number
  letterTilt: number // degrees
  letterOut: boolean
  unfold: number // degrees of the lower panel, -180 folded → 0 open
  lift: number // card shadow strength
  crease: number
}

/** Build the per-frame resolver for a given geometry. */
export function choreography(g: Geometry): (p: number) => SceneState {
  const envY = spline([
    [0.2, g.envY0],
    [LETTER_OUT_AT, g.envY1],
    [0.78, g.envY1 + g.vh * 0.2],
    [1, g.envY1 + g.vh * 0.3],
  ])
  const envScale = spline([
    [LETTER_OUT_AT, 1],
    [0.8, 0.88],
  ])
  const envOpacity = spline([
    [0.5, 1],
    [0.78, 0.38],
    [0.95, 0],
  ])
  const letterY = spline([
    [0.22, g.letterY0],
    [LETTER_OUT_AT, g.letterY1],
    [0.7, g.yMid],
    [0.93, g.yF],
  ])
  const letterScale = spline([
    [LETTER_OUT_AT, g.s0],
    [0.74, 1],
  ])
  const letterTilt = spline([
    [0.22, 0],
    [0.38, 7],
    [0.62, 0],
  ])
  const lift = spline([
    [0.2, 0.3],
    [0.5, 1],
    [0.84, 1],
    [0.98, 0],
  ])
  const crease = spline([
    [0.8, 1],
    [0.97, 0],
  ])

  return (p) => ({
    hint: 1 - seg(p, 0, 0.05),
    float: 1 - seg(p, 0, 0.08),
    seal: easeOut(seg(p, 0.03, 0.15)),
    flap: 180 * easeInOut(seg(p, 0.07, 0.34)),
    flapShadow: 1 - seg(p, 0.07, 0.2),
    envY: envY(p),
    envScale: envScale(p),
    envOpacity: envOpacity(p),
    letterY: letterY(p),
    letterScale: letterScale(p),
    letterTilt: letterTilt(p),
    letterOut: p >= LETTER_OUT_AT,
    unfold: -180 * (1 - easeInOutSine(seg(p, 0.62, 0.88))),
    lift: lift(p),
    crease: crease(p),
  })
}
