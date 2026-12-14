import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { fill } from '../lib/template'
import type { Lang } from '../lib/time'
import { en } from './en'
import { fr, type MessageKey } from './fr'

const dictionaries = { en, fr }
const STORAGE_KEY = 'yvanna-lang'

type LanguageContextValue = {
  lang: Lang
  setLang: (lang: Lang) => void
  /** Shows a language without remembering it as the visitor's choice
   *  (the language the couple picked for this invitation). */
  adopt: (lang: Lang) => void
  /** True once the guest picked a language on this device. */
  chosen: boolean
  /** Interface text: t('rsvp.lede', { name: 'Ama', date: '10 December 2026' }) */
  t: (key: MessageKey, values?: Record<string, string | number>) => string
  /** Picks the right version of a couple-written text: pick(event.title_fr, event.title_en).
   *  English falls back to French when the couple hasn't translated it. */
  pick: (frText: string | null | undefined, enText: string | null | undefined) => string
}

const LanguageContext = createContext<LanguageContextValue | null>(null)

function savedLang(): Lang | null {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'en' || saved === 'fr') return saved
  } catch {
    // Private browsing can block localStorage.
  }
  return null
}

/** French by default; English only once the guest has chosen it. */
function initialLang(): Lang {
  return savedLang() ?? 'fr'
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang)
  const [chosen, setChosen] = useState(() => savedLang() !== null)

  const setLang = useCallback((next: Lang) => {
    setLangState(next)
    setChosen(true)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Not saved, but the switch still works for this visit.
    }
  }, [])

  const adopt = useCallback((next: Lang) => setLangState(next), [])

  // Keep <html lang> in sync so screen readers pronounce the text correctly.
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  const value = useMemo<LanguageContextValue>(() => {
    const dict = dictionaries[lang]
    return {
      lang,
      setLang,
      adopt,
      chosen,
      t: (key, values) => {
        const text = dict[key] ?? fr[key] ?? key
        if (!values) return text
        return fill(
          text,
          Object.fromEntries(Object.entries(values).map(([k, v]) => [k, String(v)])),
        )
      },
      pick: (frText, enText) => (lang === 'fr' ? frText || enText : enText || frText) ?? '',
    }
  }, [lang, setLang, adopt, chosen])

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

// eslint-disable-next-line react/only-export-components -- hook belongs with its provider
export function useT(): LanguageContextValue {
  const value = useContext(LanguageContext)
  if (!value) throw new Error('useT must be used inside <LanguageProvider>')
  return value
}
