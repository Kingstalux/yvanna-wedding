import { Navigate } from 'react-router'
import { TOKEN_STORAGE_KEY } from '../InvitationProvider'
import { PersonalPage } from './PersonalPage'

/** "/" brings a guest back to the invitation last opened on this device. */
export function HomeRedirect() {
  let token: string | null = null
  try {
    token = localStorage.getItem(TOKEN_STORAGE_KEY)
  } catch {
    // Storage blocked.
  }
  return token ? <Navigate to={`/i/${encodeURIComponent(token)}`} replace /> : <PersonalPage />
}
