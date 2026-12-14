import { useState } from 'react'
import mtnLogo from '../../assets/pay/mtn-momo.svg'
import orangeLogo from '../../assets/pay/orange-money.svg'
import { useT } from '../../i18n/LanguageProvider'
import { copyText } from '../../lib/clipboard'
import { formatPayNumber } from '../../lib/rapa'
import type { PayProvider } from '../types'
import type { PayWay } from './payAccounts'

/*
 * The couple's Mobile Money accounts, with their network logo, number and
 * holder, each easy to copy. Shared by the Rapa purchase and the donation
 * (pattern from Portfolio/wedding's gift dialog). The networks come from the
 * studio settings, never guessed: a number without one shows no logo.
 */

const LOGOS: Record<PayProvider, string> = { mtn: mtnLogo, orange: orangeLogo }

function CopyValue({ value, label, display }: { value: string; label: string; display: string }) {
  const { t } = useT()
  const [done, setDone] = useState(false)
  return (
    <span className="pw-copy">
      <span className="pw-value">{display}</span>
      <button
        type="button"
        className={`pw-copy-btn${done ? ' is-done' : ''}`}
        aria-label={label}
        onClick={async (e) => {
          e.preventDefault()
          e.stopPropagation()
          await copyText(value)
          setDone(true)
          window.setTimeout(() => setDone(false), 1800)
        }}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true">
          {done ? (
            <path d="M3 8.5 6.5 12 13 4.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
          ) : (
            <g fill="none" stroke="currentColor" strokeWidth="1.2">
              <rect x="5" y="5" width="8.5" height="8.5" rx="1.6" />
              <path d="M10.5 5V3.2a.7.7 0 0 0-.7-.7H3.2a.7.7 0 0 0-.7.7v6.6c0 .4.3.7.7.7H5" />
            </g>
          )}
        </svg>
      </button>
      <span className="pw-copied" aria-live="polite">
        {done ? t('pay.copied') : ''}
      </span>
    </span>
  )
}

function WayBody({ way }: { way: PayWay }) {
  const { t } = useT()
  const label = way.provider ? t(`pay.${way.provider}`) : t('pay.other')
  return (
    <>
      <span className="pw-head">
        {way.provider ? (
          <img className="pw-logo" src={LOGOS[way.provider]} alt="" width={60} height={40} />
        ) : (
          <span className="pw-logo pw-logo-none" aria-hidden="true" />
        )}
        <span className="pw-name">{label}</span>
      </span>
      <span className="pw-line">
        <span className="pw-key">{t('pay.number')}</span>
        <CopyValue
          value={way.number}
          display={formatPayNumber(way.number)}
          label={t('pay.copyNumber', { number: formatPayNumber(way.number) })}
        />
      </span>
      <span className="pw-line">
        <span className="pw-key">{t('pay.holder')}</span>
        <CopyValue value={way.holder} display={way.holder} label={t('pay.copyHolder')} />
      </span>
    </>
  )
}

/**
 * The accounts as cards. With `selected` + `onSelect` they become a radio
 * group (the guest says which account they paid).
 */
export function PayWays({
  ways,
  name,
  legend,
  hint,
  selected,
  onSelect,
  error,
}: {
  ways: PayWay[]
  name: string
  legend: string
  hint?: string
  selected?: string
  onSelect?: (key: string) => void
  error?: string
}) {
  if (!onSelect) {
    return (
      <ul className="pw-list">
        {ways.map((w) => (
          <li key={w.key} className="pw-card">
            <WayBody way={w} />
          </li>
        ))}
      </ul>
    )
  }
  return (
    <fieldset className="pw-field">
      <legend className="order-label">{legend}</legend>
      {hint && <p className="field-hint">{hint}</p>}
      <div className="pw-list">
        {ways.map((w) => (
          <label key={w.key} className={`pw-card is-choice${selected === w.key ? ' is-on' : ''}`}>
            <input type="radio" name={name} value={w.key} checked={selected === w.key} onChange={() => onSelect(w.key)} />
            <span className="pw-radio" aria-hidden="true" />
            <WayBody way={w} />
          </label>
        ))}
      </div>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  )
}
