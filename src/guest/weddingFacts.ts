import { dayKey, formatDaySpan, formatFullDay, type Lang } from '../lib/time'
import type { DayGroup, WeddingEvent } from './types'

/*
 * The wedding's dates and places, read from the Programme the couple manages
 * in the studio. Translations hold only interface wording, never these facts.
 */

type Pick = (fr: string, en: string) => string

export type DayFacts = {
  /** "samedi 13 février 2027", or "13 & 14 février 2027" over several days. */
  when: string
  /** One ceremony: its place. Several: their titles. */
  detail: string
  /** The first moment of the day. */
  first: WeddingEvent
  last: WeddingEvent
}

const byStart = (a: WeddingEvent, b: WeddingEvent) => a.starts_at.localeCompare(b.starts_at)

/** "Batcham, Mbouda, Cameroun" without repeats or blanks. */
export const placeOf = (e: WeddingEvent) => [...new Set([e.venue, e.city].map((x) => x.trim()).filter(Boolean))].join(', ')

function when(events: WeddingEvent[], lang: Lang) {
  const days = new Set(events.map((e) => dayKey(e.starts_at)))
  return days.size === 1 ? formatFullDay(events[0].starts_at, lang) : formatDaySpan(events.map((e) => e.starts_at), lang)
}

/** One summary per day group (traditional / Yaoundé), when the Programme has it. */
export function dayFacts(events: WeddingEvent[], group: DayGroup, lang: Lang, pick: Pick): DayFacts | null {
  const list = events.filter((e) => e.day_group === group).sort(byStart)
  if (list.length === 0) return null
  return {
    when: when(list, lang),
    detail: list.length === 1 ? placeOf(list[0]) : list.map((e) => pick(e.title_fr, e.title_en)).join(' · '),
    first: list[0],
    last: list[list.length - 1],
  }
}

/** The hero's date line: "13 & 20 février 2027" (or the countdown day without events). */
export function weddingDates(events: WeddingEvent[], countdownAt: string, lang: Lang) {
  return formatDaySpan(events.length ? events.map((e) => e.starts_at) : [countdownAt], lang)
}

/** "Samedi 13 février 2027 · Batcham": the day being counted down to, and where. */
export function countdownLine(events: WeddingEvent[], countdownAt: string, lang: Lang) {
  const day = dayKey(countdownAt)
  const same = events.filter((e) => dayKey(e.starts_at) === day).sort(byStart)
  const where = same.length === 1 ? same[0].venue.trim() || same[0].city.trim() : same[0]?.city.split(',')[0].trim()
  const date = formatFullDay(countdownAt, lang)
  return [date.charAt(0).toUpperCase() + date.slice(1), where].filter(Boolean).join(' · ')
}
