import { studioLocale } from './i18n'

/** Swaps the `sort` of two neighbours. Returns the patches to send. */
export function moveSort<T extends { id: string; sort: number }>(list: T[], index: number, dir: -1 | 1) {
  const other = list[index + dir]
  const item = list[index]
  if (!other || !item) return []
  // Give distinct values even when sorts were equal.
  const a = Math.min(item.sort, other.sort)
  const b = a === Math.max(item.sort, other.sort) ? a + 1 : Math.max(item.sort, other.sort)
  return dir === -1
    ? [
        { id: item.id, patch: { sort: a } },
        { id: other.id, patch: { sort: b } },
      ]
    : [
        { id: item.id, patch: { sort: b } },
        { id: other.id, patch: { sort: a } },
      ]
}

/** "12 févr., 14:05" in Douala time, in the studio language. */
export function formatStamp(iso: string | null | undefined) {
  if (!iso) return '—'
  return new Intl.DateTimeFormat(studioLocale(), {
    timeZone: 'Africa/Douala',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso))
}
