import { useId, useMemo } from 'react'
import { cx } from '../lib/cx'
import { DEFAULT_COUNTRY, flagOf, sortedCountries } from '../lib/countries'
import styles from './Form.module.css'
import { Select } from './Select'
import own from './PhoneField.module.css'

type Props = {
  label: string
  /** The country (ISO code, e.g. "CM"). */
  iso: string
  /** The number without its country code, as typed. */
  value: string
  onIso: (iso: string) => void
  onValue: (value: string) => void
  /** Accessible name of the country picker ("Indicatif du pays"). */
  countryLabel: string
  /** Language of the country names ("fr-FR", "en-GB"). */
  locale: string
  placeholder?: string
  error?: string | null
}

/**
 * A phone number with its country: a picker of country codes (Cameroon
 * first and by default) beside the number. The studio's boxed look.
 */
export function PhoneField({ label, iso, value, onIso, onValue, countryLabel, locale, placeholder, error }: Props) {
  const id = useId()
  const options = useMemo(
    () =>
      sortedCountries(locale).map((c) => ({
        value: c.iso,
        label: `${flagOf(c.iso)} ${c.name} +${c.dial}`,
        short: `${flagOf(c.iso)} +${c.dial}`,
      })),
    [locale],
  )
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      <div className={own.row}>
        <Select
          className={own.country}
          look="box"
          value={iso || DEFAULT_COUNTRY}
          options={options}
          onChange={onIso}
          aria-label={countryLabel}
        />
        <input
          id={id}
          className={cx(styles.control, styles.box, own.number, error && styles.invalid)}
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          value={value}
          placeholder={placeholder}
          aria-invalid={error ? true : undefined}
          onChange={(e) => onValue(e.target.value)}
        />
      </div>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
