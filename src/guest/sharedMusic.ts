import { createContext, useContext } from 'react'
import type { Music } from './useMusic'

/**
 * The invitation's one song, owned by the /i/:token layout so it keeps playing
 * while the guest moves between the invitation and the gift page.
 */
export const MusicContext = createContext<Music | null>(null)

export function useSharedMusic(): Music {
  const music = useContext(MusicContext)
  if (!music) throw new Error('useSharedMusic used outside the invitation layout')
  return music
}
