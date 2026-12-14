/** A Google Maps search for the venue as the couple wrote it (no invented address). */
export function mapsUrl(query: string): string | null {
  const q = query.trim()
  if (!q) return null
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`
}
