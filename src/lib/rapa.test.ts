import { describe, expect, it } from 'vitest'
import {
  activeOptionGroups,
  clampQuantity,
  formatFcfa,
  formatPayNumber,
  optionsComplete,
  rapaTotal,
} from './rapa'

describe('rapa', () => {
  it('multiplies the unit price', () => {
    expect(rapaTotal(4000, 1)).toBe(4000)
    expect(rapaTotal(4000, 2)).toBe(8000)
    expect(rapaTotal(4000, 3)).toBe(12000)
  })

  it('keeps the quantity within bounds', () => {
    expect(clampQuantity(0, 20)).toBe(1)
    expect(clampQuantity(25, 20)).toBe(20)
    expect(clampQuantity(2.7, 20)).toBe(2)
    expect(clampQuantity(Number.NaN, 20)).toBe(1)
  })

  it('formats amounts and numbers', () => {
    expect(formatFcfa(12000)).toBe('12 000 FCFA')
    expect(formatPayNumber('656952779')).toBe('656 95 27 79')
  })

  it('validates options', () => {
    const groups = activeOptionGroups([
      { id: 'taille', label_fr: 'Taille', label_en: 'Size', choices: ['3 yards', '6 yards'] },
      { id: 'vide', label_fr: 'Vide', label_en: '', choices: [] },
      'junk',
    ])
    expect(groups.map((g) => g.id)).toEqual(['taille'])
    expect(optionsComplete(groups, {})).toBe(false)
    expect(optionsComplete(groups, { taille: '6 yards' })).toBe(true)
  })
})
