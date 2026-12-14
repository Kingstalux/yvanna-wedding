/**
 * One module of studio texts: French (the source) and English with the same
 * keys. `{placeholders}` are filled in by t(key, values).
 */
export function defineMessages<const T extends Record<string, string>>(m: {
  fr: T
  en: { [K in keyof T]: string }
}) {
  return m
}
