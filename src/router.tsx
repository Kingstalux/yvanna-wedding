import { createBrowserRouter, type RouteObject } from 'react-router'
import { ErrorPage } from './app/ErrorPage'
import { RootLayout } from './app/RootLayout'
import { HomeRedirect } from './guest/pages/HomeRedirect'
import { InvitationLayout, InvitationPage } from './guest/pages/InvitationPage'
import { PersonalPage } from './guest/pages/PersonalPage'

/*
 *   /i/:token          a guest's personal invitation (cover, then the page)
 *   /i/:token/cadeaux  the gift list (loaded on demand)
 *   /i/:token/rapa     the wedding Rapa and its order (loaded on demand)
 *   /admin/...    the couple's studio (loaded on demand)
 *   /             back to this device's invitation, else "personal" page
 *   anything else "This invitation is personal"
 */
const routes: RouteObject[] = [
  {
    path: '/i/:token',
    element: <InvitationLayout />,
    children: [
      { index: true, element: <InvitationPage /> },
      {
        path: 'cadeaux',
        lazy: async () => ({ Component: (await import('./guest/pages/GiftsPage')).GiftsPage }),
      },
      {
        path: 'rapa',
        lazy: async () => ({ Component: (await import('./guest/pages/RapaPage')).RapaPage }),
      },
    ],
  },
  { path: '/', element: <HomeRedirect /> },
  {
    path: '/admin/*',
    lazy: async () => ({ Component: (await import('./admin/StudioApp')).StudioApp }),
  },
  { path: '*', element: <PersonalPage /> },
]

export const router = createBrowserRouter([
  { element: <RootLayout />, errorElement: <ErrorPage />, children: routes },
])
