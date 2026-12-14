import { fill } from '../../lib/template'
import * as modules from './messages'

/*
 * The studio's texts, in French (default) and English. Each page has its own
 * module in ./messages (keys prefixed with the page name); they are merged
 * here. The guest site has its own dictionaries (src/i18n) and never follows
 * the studio's language.
 */

type Modules = typeof modules
type Merge<U> = (U extends unknown ? (k: U) => void : never) extends (k: infer I) => void ? I : never
type AllFr = Merge<Modules[keyof Modules]['fr']>

export type StudioKey = keyof AllFr & string
export type StudioLang = 'fr' | 'en'

const fr = Object.assign({}, ...Object.values(modules).map((m) => m.fr)) as Record<StudioKey, string>
const en = Object.assign({}, ...Object.values(modules).map((m) => m.en)) as Record<StudioKey, string>
const dictionaries: Record<StudioLang, Record<StudioKey, string>> = { fr, en }

let current: StudioLang = 'fr'

/** Set by the language provider; read by st() outside components. */
export function setCurrentStudioLang(lang: StudioLang) {
  current = lang
}
export function currentStudioLang(): StudioLang {
  return current
}

/** Studio text in the current language: st('guests.title', { n: 3 }). */
export function st(key: StudioKey, values?: Record<string, string | number>): string {
  const text = dictionaries[current][key] ?? fr[key] ?? key
  if (!values) return text
  return fill(text, Object.fromEntries(Object.entries(values).map(([k, v]) => [k, String(v)])))
}

/** "fr-FR" or "en-GB", for dates and numbers. */
export function studioLocale(): string {
  return current === 'fr' ? 'fr-FR' : 'en-GB'
}
