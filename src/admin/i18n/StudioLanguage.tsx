import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { supabase } from '../../lib/supabase'
import { setCurrentStudioLang, st, studioLocale, type StudioKey, type StudioLang } from '.'

const STORAGE_KEY = 'yvanna-studio-lang'

type Value = {
  lang: StudioLang
  setLang: (lang: StudioLang) => void
  t: (key: StudioKey, values?: Record<string, string | number>) => string
  locale: string
}

const Ctx = createContext<Value | null>(null)

function saved(): StudioLang | null {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    return v === 'en' || v === 'fr' ? v : null
  } catch {
    return null
  }
}

/**
 * The studio's language: French by default. The choice is kept on this
 * device and in the signed-in account (so it follows the couple to another
 * device after signing in).
 */
export function StudioLanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<StudioLang>(() => saved() ?? 'fr')
  setCurrentStudioLang(lang)

  // The account's saved choice wins after signing in.
  useEffect(() => {
    const apply = (meta: unknown) => {
      const v = (meta as { studio_lang?: unknown } | undefined)?.studio_lang
      if (v === 'fr' || v === 'en') {
        setLangState(v)
        try {
          localStorage.setItem(STORAGE_KEY, v)
        } catch {
          // Not kept on this device.
        }
      }
    }
    supabase.auth.getSession().then(({ data }) => apply(data.session?.user.user_metadata))
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN') apply(session?.user.user_metadata)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    const prev = document.documentElement.lang
    document.documentElement.lang = lang
    return () => {
      document.documentElement.lang = prev
    }
  }, [lang])

  const setLang = useCallback((next: StudioLang) => {
    setCurrentStudioLang(next)
    setLangState(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Not kept on this device.
    }
    // Remember it in the account too (ignored when signed out).
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) supabase.auth.updateUser({ data: { studio_lang: next } }).catch(() => {})
    })
  }, [])

  const value = useMemo<Value>(
    () => ({ lang, setLang, t: (key, values) => st(key, values), locale: studioLocale() }),
    [lang, setLang],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

// eslint-disable-next-line react/only-export-components -- hook belongs with its provider
export function useStudioT(): Value {
  const v = useContext(Ctx)
  if (!v) throw new Error('useStudioT must be used inside <StudioLanguageProvider>')
  return v
}
