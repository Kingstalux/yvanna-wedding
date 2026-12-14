import { describe, expect, it } from 'vitest'
import type { WeddingEvent } from './types'
import { countdownLine, dayFacts, weddingDates } from './weddingFacts'

const ev = (p: Partial<WeddingEvent>): WeddingEvent => ({
  id: p.title_fr ?? 'x',
  kind: 'other',
  day_group: 'yaounde',
  title_fr: '',
  title_en: '',
  description_fr: '',
  description_en: '',
  dress_fr: '',
  dress_en: '',
  starts_at: '2027-02-20T12:00:00Z',
  time_tbc: false,
  venue: '',
  city: '',
  maps_query: '',
  ...p,
})
const pick = (fr: string) => fr

const events = [
  ev({ kind: 'traditional', day_group: 'traditional', title_fr: 'Mariage traditionnel', starts_at: '2027-02-13T11:00:00Z', venue: 'Batcham', city: 'Mbouda, Cameroun' }),
  ev({ title_fr: 'Soirée', starts_at: '2027-02-20T19:00:00Z', city: 'Yaoundé' }),
  ev({ title_fr: 'Mariage civil', starts_at: '2027-02-20T09:00:00Z', city: 'Yaoundé' }),
]

describe('wedding facts from the Programme', () => {
  it('describes a one-ceremony day by its place', () => {
    const d = dayFacts(events, 'traditional', 'fr', pick)!
    expect(d.when).toBe('samedi 13 février 2027')
    expect(d.detail).toBe('Batcham, Mbouda, Cameroun')
  })
  it('lists the ceremonies of a fuller day in time order', () => {
    const d = dayFacts(events, 'yaounde', 'en', pick)!
    expect(d.when).toBe('Saturday 20 February 2027')
    expect(d.detail).toBe('Mariage civil · Soirée')
    expect(d.last.title_fr).toBe('Soirée')
  })
  it('returns nothing for a day without events', () => {
    expect(dayFacts([], 'yaounde', 'fr', pick)).toBeNull()
  })
  it('builds the hero dates and the countdown line', () => {
    expect(weddingDates(events, '2027-02-13T11:00:00Z', 'fr')).toBe('13 & 20 février 2027')
    expect(weddingDates([], '2027-02-13T11:00:00Z', 'en')).toBe('13 February 2027')
    expect(countdownLine(events, '2027-02-13T11:00:00Z', 'fr')).toBe('Samedi 13 février 2027 · Batcham')
  })
})
