import { describe, expect, it } from 'vitest'
import { ImportFormatError, parseGuestRows, parseLang } from './guestImport'

describe('parseGuestRows', () => {
  it('reads French or English headers in any order (an old Places column is ignored)', () => {
    const r = parseGuestRows([
      ['Téléphone', 'Nom', 'Places', 'Langue'],
      ['6 77 12 34 56', 'Famille  Kamga', 4, 'Français'],
      [699887766, 'Paul Etoa', '', 'English'],
      ['', 'Marie Abena', 2, ''],
    ])
    expect(r.rows).toEqual([
      { name: 'Famille Kamga', phone: '237677123456', lang: 'fr' },
      { name: 'Paul Etoa', phone: '237699887766', lang: 'en' },
      { name: 'Marie Abena', phone: null },
    ])
    expect(r.problems).toEqual([])
  })

  it('reads couple invitations from the second name and phone', () => {
    const r = parseGuestRows([
      ['Nom', 'Téléphone', 'Nom 2', 'Téléphone 2', 'Places'],
      ['Jean Dupont', '677123456', 'Marie Dupont', '699887766', 5],
    ])
    expect(r.rows).toEqual([
      { name: 'Jean Dupont', phone: '237677123456', partner_name: 'Marie Dupont', partner_phone: '237699887766' },
    ])
  })

  it('reports bad rows with Excel row numbers and skips blanks', () => {
    const r = parseGuestRows([
      ['Nom', 'Téléphone', 'Places', 'Langue'],
      ['Ama', '677123456', 1, ''],
      ['', '', '', ''],
      ['', '677000000', '', ''],
      ['Paul', '12345', '', ''],
      ['Jean', '', 40, ''],
      ['Luc', '', 1, 'allemand'],
    ])
    expect(r.rows).toHaveLength(2)
    expect(r.problems.map((p) => p.row)).toEqual([4, 5, 7])
  })

  it('flags duplicates by phone (either person), or by name without phone', () => {
    const r = parseGuestRows([
      ['Nom', 'Téléphone', 'Nom 2', 'Téléphone 2'],
      ['Ama', '677123456', '', ''],
      ['Ama bis', '+237 677 12 34 56', '', ''],
      ['Paul', '', '', ''],
      ['paul', '', '', ''],
      ['Jean', '690000001', 'Marie', '690000002'],
      ['Marie seule', '690000002', '', ''],
    ])
    expect(r.duplicates).toEqual([
      { row: 3, name: 'Ama bis' },
      { row: 5, name: 'paul' },
      { row: 7, name: 'Marie seule' },
    ])
  })

  it('needs a name column', () => {
    expect(() => parseGuestRows([['Téléphone'], ['677123456']])).toThrow(ImportFormatError)
  })

  it('understands language words', () => {
    expect(parseLang('FR')).toBe('fr')
    expect(parseLang('anglais')).toBe('en')
    expect(parseLang('???')).toBeNull()
  })
})
