import { useEffect } from 'react'
import type { Settings } from './types'

const HEX = /^#[0-9a-f]{6}$/i

/** Applies the couple's optional colour overrides (studio → Vue d’ensemble). */
export function useTheme(theme: Settings['theme']) {
  useEffect(() => {
    const root = document.documentElement
    const set = (name: string, value?: string) => {
      if (value && HEX.test(value)) root.style.setProperty(name, value)
      else root.style.removeProperty(name)
    }
    set('--purple', theme.purple)
    set('--gold', theme.gold)
    set('--ivory', theme.ivory)
    return () => {
      for (const n of ['--purple', '--gold', '--ivory']) root.style.removeProperty(n)
    }
  }, [theme.purple, theme.gold, theme.ivory])
}
