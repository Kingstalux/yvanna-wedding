import { useEffect, useLayoutEffect } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { AdminLayout } from './AdminLayout'
import { AuthProvider } from './AuthProvider'
import { st } from './i18n'
import { StudioLanguageProvider, useStudioT } from './i18n/StudioLanguage'
import { GuestBookPage } from './pages/GuestBookPage'
import { GuestsPage } from './pages/GuestsPage'
import { LoginPage } from './pages/LoginPage'
import { MusicPage } from './pages/MusicPage'
import { OverviewPage } from './pages/OverviewPage'
import { PhotosPage } from './pages/PhotosPage'
import { ProgrammePage } from './pages/ProgrammePage'
import { RapaPage } from './pages/RapaPage'
import { RegistryPage } from './pages/RegistryPage'
import { ResetPasswordPage } from './pages/ResetPasswordPage'
import { ResponsesPage } from './pages/ResponsesPage'
import { SettingsPage } from './pages/SettingsPage'
import { StoryPage } from './pages/StoryPage'
import { TablesPage } from './pages/TablesPage'
import { TextsPage } from './pages/TextsPage'
import { RequireAdmin } from './RequireAdmin'

/*
 * Everything under /admin. This file (and all it imports) is loaded only when
 * someone opens the studio, so guests never download the studio's code.
 */
export function StudioApp() {
  return (
    <StudioLanguageProvider>
      <Studio />
    </StudioLanguageProvider>
  )
}

function Studio() {
  const { lang } = useStudioT()
  useEffect(() => {
    document.title = st('common.studio')
  }, [lang])

  // The studio's tighter radii (see tokens.css); set before the first paint.
  useLayoutEffect(() => {
    document.documentElement.dataset.area = 'studio'
    // The studio's own tab icon (index.html also sets it on a direct visit).
    const icons = [...document.querySelectorAll<HTMLLinkElement>('link[rel=icon]')]
    const swap = (from: string, to: string) =>
      icons.forEach((l) => (l.href = l.href.replace(from, to)))
    swap('/favicon-', '/studio-favicon-')
    return () => {
      delete document.documentElement.dataset.area
      swap('/studio-favicon-', '/favicon-')
    }
  }, [])

  return (
    <AuthProvider>
      <Routes>
        <Route path="login" element={<LoginPage />} />
        <Route path="reset-password" element={<ResetPasswordPage />} />

        <Route
          element={
            <RequireAdmin>
              <AdminLayout />
            </RequireAdmin>
          }
        >
          <Route index element={<OverviewPage />} />
          <Route path="invites" element={<GuestsPage />} />
          <Route path="reponses" element={<ResponsesPage />} />
          <Route path="tables" element={<TablesPage />} />
          <Route path="programme" element={<ProgrammePage />} />
          <Route path="histoire" element={<StoryPage />} />
          <Route path="photos" element={<PhotosPage />} />
          <Route path="galerie" element={<Navigate to="/admin/photos" replace />} />
          <Route path="cadeaux" element={<RegistryPage />} />
          <Route path="rapa" element={<RapaPage />} />
          <Route path="livre-dor" element={<GuestBookPage />} />
          <Route path="textes" element={<TextsPage />} />
          <Route path="musique" element={<MusicPage />} />
          <Route path="reglages" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Route>
      </Routes>
    </AuthProvider>
  )
}
