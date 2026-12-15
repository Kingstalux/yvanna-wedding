import { describe, expect, it } from 'vitest'
import { formatPhone, joinPhone, normalizePhone, splitPhone } from './phone'

describe('normalizePhone', () => {
  it('adds the Cameroon country code to local numbers', () => {
    expect(normalizePhone('6 77 12 34 56')).toEqual({ ok: true, phone: '237677123456' })
    expect(normalizePhone('677-123-456')).toEqual({ ok: true, phone: '237677123456' })
    expect(normalizePhone(677123456)).toEqual({ ok: true, phone: '237677123456' }) // Excel number cell
  })

  it('keeps numbers that already have a country code', () => {
    expect(normalizePhone('+237 677 12 34 56')).toEqual({ ok: true, phone: '237677123456' })
    expect(normalizePhone('00237677123456')).toEqual({ ok: true, phone: '237677123456' })
    expect(normalizePhone('+33 6 12 34 56 78')).toEqual({ ok: true, phone: '33612345678' })
  })

  it('treats an empty cell as "no phone"', () => {
    expect(normalizePhone('')).toEqual({ ok: true, phone: null })
    expect(normalizePhone(null)).toEqual({ ok: true, phone: null })
  })

  it('rejects things that are not phone numbers', () => {
    expect(normalizePhone('12345')).toEqual({ ok: false, input: '12345' })
    expect(normalizePhone('+237 677 12')).toEqual({ ok: false, input: '+237 677 12' })
    expect(normalizePhone('call me')).toEqual({ ok: false, input: 'call me' })
  })
})

describe('formatPhone', () => {
  it('formats Cameroonian numbers in pairs', () => {
    expect(formatPhone('237677123456')).toBe('+237 6 77 12 34 56')
    expect(formatPhone('33612345678')).toBe('+33 612345678')
    expect(formatPhone('18765551234')).toBe('+1876 5551234')
    expect(formatPhone(null)).toBe('')
  })
})

describe('splitPhone', () => {
  it('opens on Cameroon when there is no number', () => {
    expect(splitPhone(null)).toEqual({ iso: 'CM', national: '' })
  })
  it('finds the country from the stored number', () => {
    expect(splitPhone('237677123456')).toEqual({ iso: 'CM', national: '677123456' })
    expect(splitPhone('33612345678')).toEqual({ iso: 'FR', national: '612345678' })
    expect(splitPhone('14155550123')).toEqual({ iso: 'US', national: '4155550123' })
    expect(splitPhone('442071234567')).toEqual({ iso: 'GB', national: '2071234567' })
  })
})

describe('joinPhone', () => {
  it('builds Cameroonian numbers', () => {
    expect(joinPhone('CM', '6 77 12 34 56')).toEqual({ ok: true, phone: '237677123456' })
    expect(joinPhone('CM', '')).toEqual({ ok: true, phone: null })
    expect(joinPhone('CM', '677 12')).toEqual({ ok: false, input: '677 12' })
    expect(joinPhone('CM', '912345678')).toEqual({ ok: false, input: '912345678' })
  })
  it('adds the chosen country code and drops the trunk 0', () => {
    expect(joinPhone('FR', '06 12 34 56 78')).toEqual({ ok: true, phone: '33612345678' })
    expect(joinPhone('BE', '0470 12 34 56')).toEqual({ ok: true, phone: '32470123456' })
    expect(joinPhone('IT', '06 1234 5678')).toEqual({ ok: true, phone: '390612345678' })
    expect(joinPhone('US', '(415) 555-0123')).toEqual({ ok: true, phone: '14155550123' })
  })
  it('takes a pasted international number as it is', () => {
    expect(joinPhone('CM', '+33 6 12 34 56 78')).toEqual({ ok: true, phone: '33612345678' })
    expect(joinPhone('FR', '00237677123456')).toEqual({ ok: true, phone: '237677123456' })
  })
  it('rejects numbers that are too short', () => {
    expect(joinPhone('FR', '12')).toEqual({ ok: false, input: '12' })
    expect(joinPhone('CI', '67712')).toEqual({ ok: false, input: '67712' })
  })
})
