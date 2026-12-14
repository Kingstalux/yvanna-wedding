import { Fragment, useState, type ReactNode } from 'react'
import { useT } from '../../i18n/LanguageProvider'
import type { MessageKey } from '../../i18n/fr'
import { copyText } from '../../lib/clipboard'

/** Renders a title whose words in <em>…</em> are set in italic (no raw HTML). */
export function RichTitle({ text }: { text: string }) {
  const parts = text.split(/(<em>.*?<\/em>)/g).filter(Boolean)
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith('<em>') ? <em key={i}>{p.slice(4, -5)}</em> : <Fragment key={i}>{p}</Fragment>,
      )}
    </>
  )
}

/** Eyebrow, title and optional lede, centred. */
export function SectionHead({
  id,
  eyebrow,
  title,
  lede,
  children,
}: {
  id: string
  eyebrow: MessageKey
  title: MessageKey
  lede?: MessageKey | null
  children?: ReactNode
}) {
  const { t } = useT()
  return (
    <header className="section-head">
      <p className="eyebrow" data-reveal>
        {t(eyebrow)}
      </p>
      <h2 id={id} className="section-title" data-reveal>
        <RichTitle text={t(title)} />
      </h2>
      {lede && (
        <p className="lede" data-reveal>
          {t(lede)}
        </p>
      )}
      {children}
    </header>
  )
}

/** A couple-written text: blank lines start new paragraphs. */
export function Paragraphs({ text, className }: { text: string; className?: string }) {
  const paras = text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
  return (
    <>
      {paras.map((p, i) => (
        <p key={i} className={className} data-reveal>
          {p.split('\n').map((line, j) => (
            <Fragment key={j}>
              {j > 0 && <br />}
              {line}
            </Fragment>
          ))}
        </p>
      ))}
    </>
  )
}

/** A copy-to-clipboard button that confirms for a moment. */
export function CopyButton({ value, label }: { value: string; label: string }) {
  const { t } = useT()
  const [done, setDone] = useState(false)
  return (
    <button
      type="button"
      className="copy-btn"
      aria-label={label}
      onClick={async () => {
        await copyText(value)
        setDone(true)
        window.setTimeout(() => setDone(false), 1800)
      }}
    >
      <svg viewBox="0 0 16 16" aria-hidden="true">
        {done ? (
          <path d="M3 8.5 6.5 12 13 4.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
        ) : (
          <g fill="none" stroke="currentColor" strokeWidth="1.2">
            <rect x="5" y="5" width="8.5" height="8.5" rx="1" />
            <path d="M10.5 5V3.2a.7.7 0 0 0-.7-.7H3.2a.7.7 0 0 0-.7.7v6.6c0 .4.3.7.7.7H5" />
          </g>
        )}
      </svg>
      <span aria-live="polite">{done ? t('rapa.copied') : t('rapa.copy')}</span>
    </button>
  )
}

/** −  n  + stepper for small whole numbers. */
export function Stepper({
  value,
  min,
  max,
  onChange,
  label,
  lessLabel,
  moreLabel,
  id,
}: {
  value: number
  min: number
  max: number
  onChange: (n: number) => void
  label: string
  lessLabel: string
  moreLabel: string
  id: string
}) {
  return (
    <div className="stepper" role="group" aria-labelledby={`${id}-label`}>
      <span id={`${id}-label`} className="sr-only">
        {label}
      </span>
      <button
        type="button"
        aria-label={lessLabel}
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
      >
        −
      </button>
      <output aria-live="polite" aria-label={label}>
        {value}
      </output>
      <button
        type="button"
        aria-label={moreLabel}
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
      >
        +
      </button>
    </div>
  )
}

/** Script fonts draw "&" illegibly: set it in the serif italic instead. */
export function WithAmp({ text }: { text: string }) {
  const parts = text.split('&')
  return (
    <>
      {parts.map((p, i) => (
        <span key={i}>
          {i > 0 && <span className="amp">&amp;</span>}
          {p}
        </span>
      ))}
    </>
  )
}
