/** The dress-code colours stored in settings.dress_colours. */
export type DressColour = { hex: string; name_fr: string; name_en: string }
export const MAX_COLOURS = 8
const HEX = /^#[0-9a-f]{6}$/i

/** Reads the stored JSON defensively: anything malformed is dropped. */
export function toColours(v: unknown): DressColour[] {
  if (!Array.isArray(v)) return []
  return v
    .filter((c): c is DressColour => !!c && typeof c === 'object' && HEX.test(String((c as DressColour).hex)))
    .map((c) => ({ hex: c.hex, name_fr: String(c.name_fr ?? ''), name_en: String(c.name_en ?? '') }))
}
