import { countryByIso, countryOfNumber, DEFAULT_COUNTRY } from './countries'

/*
 * Phone numbers are stored as digits with the country code, e.g. 237677123456,
 * which is exactly what WhatsApp links (wa.me/237677123456) expect.
 */

export type PhoneResult =
  | { ok: true; phone: string | null } // null = no phone given (allowed)
  | { ok: false; input: string } // something was typed but it isn't a valid number

/**
 * Accepts the ways people write Cameroonian numbers:
 *   "6 77 12 34 56", "677-123-456"     → 237677123456 (country code added)
 *   "+237 677 12 34 56", "00237677…"   → 237677123456
 *   "+33 6 12 34 56 78" (abroad)       → 33612345678 (kept as is)
 */
export function normalizePhone(input: string | number | null | undefined): PhoneResult {
  const raw = String(input ?? '').trim()
  if (raw === '') return { ok: true, phone: null }

  let digits = raw.replace(/\D/g, '')
  if (digits.startsWith('00')) digits = digits.slice(2)

  // Local Cameroonian number: 9 digits starting with 6 (mobile) or 2 (landline)
  if (/^[62]\d{8}$/.test(digits) && !raw.startsWith('+')) {
    return { ok: true, phone: `237${digits}` }
  }

  // International format (8–15 digits, the E.164 maximum)
  if (/^\d{8,15}$/.test(digits)) {
    // A Cameroonian number must have exactly 9 digits after 237.
    if (digits.startsWith('237') && digits.length !== 12) return { ok: false, input: raw }
    return { ok: true, phone: digits }
  }

  return { ok: false, input: raw }
}

/** A stored number split for the form: its country and the rest. Empty → Cameroon. */
export function splitPhone(phone: string | null | undefined): { iso: string; national: string } {
  const digits = (phone ?? '').replace(/\D/g, '')
  if (!digits) return { iso: DEFAULT_COUNTRY, national: '' }
  const c = countryOfNumber(digits)
  return c ? { iso: c.iso, national: digits.slice(c.dial.length) } : { iso: DEFAULT_COUNTRY, national: digits }
}

/**
 * The number from the form's country and what was typed. A number typed
 * with "+" or "00" is taken as complete, whatever country is selected.
 */
export function joinPhone(iso: string, input: string | null | undefined): PhoneResult {
  const raw = String(input ?? '').trim()
  if (raw === '') return { ok: true, phone: null }
  if (/^(\+|00)/.test(raw)) return normalizePhone(raw)

  let national = raw.replace(/\D/g, '')
  const country = countryByIso(iso)
  if (country.iso === 'CM') {
    if (national.startsWith('237') && national.length === 12) national = national.slice(3)
    return /^[62]\d{8}$/.test(national) ? { ok: true, phone: `237${national}` } : { ok: false, input: raw }
  }
  // "06 12 34 56 78" in France is +33 6 12 34 56 78 (Italy keeps its 0).
  if (national.startsWith('0') && country.iso !== 'IT') national = national.replace(/^0+/, '')
  const full = `${country.dial}${national}`
  return national.length >= 6 && /^\d{8,15}$/.test(full) ? { ok: true, phone: full } : { ok: false, input: raw }
}

/** 237677123456 → "+237 6 77 12 34 56" for display; elsewhere "+33 612345678". */
export function formatPhone(phone: string | null | undefined): string {
  if (!phone) return ''
  const cm = phone.match(/^237(\d)(\d{2})(\d{2})(\d{2})(\d{2})$/)
  if (cm) return `+237 ${cm.slice(1).join(' ')}`
  const c = countryOfNumber(phone)
  return c ? `+${c.dial} ${phone.slice(c.dial.length)}` : `+${phone}`
}
