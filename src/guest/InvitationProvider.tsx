import { useQuery, useQueryClient } from '@tanstack/react-query'
import { createContext, useContext, useEffect, useMemo } from 'react'
import type { ReactNode } from 'react'
import { useT } from '../i18n/LanguageProvider'
import * as api from './api'
import type { Invitation, PublicContent, RapaOrder, Wish } from './types'

/*
 * Gives every guest section access to:
 *  - content:    settings, programme, story, gallery
 *  - invitation: this guest's name, reply, table, wishes and Rapa orders
 *  - actions:    what a guest can do; each one updates the cached invitation
 *                so the page changes immediately without reloading.
 * Adapted from Portfolio/wedding.
 */

export const TOKEN_STORAGE_KEY = 'yvanna-token'

type Actions = {
  submitRsvp: (input: api.RsvpInput) => Promise<void>
  announceDonation: (input: api.DonationInput) => Promise<void>
  createRapaOrder: (input: api.RapaOrderInput) => Promise<RapaOrder>
  sendRapaProof: (order: RapaOrder, file: File) => Promise<void>
}

type InvitationState =
  | { status: 'loading' }
  | { status: 'invalid' }
  | { status: 'error'; error: unknown; retry: () => void }
  | {
      status: 'ready'
      token: string
      preview: boolean
      content: PublicContent
      invitation: Invitation
      actions: Actions
    }

const InvitationContext = createContext<InvitationState | null>(null)

export function InvitationProvider({
  token,
  preview = false,
  children,
}: {
  token: string
  preview?: boolean
  children: ReactNode
}) {
  const queryClient = useQueryClient()
  const { adopt, chosen } = useT()
  const queryKey = useMemo(() => ['invitation', token], [token])

  const query = useQuery({
    queryKey,
    queryFn: () => api.loadInvitation(token, preview),
    // Each load counts as a visit, so load once per page view.
    staleTime: Infinity,
  })
  const loaded = query.data ?? null

  // Remember the link on this device; forget it if it stopped working.
  useEffect(() => {
    if (preview || !query.isSuccess) return
    try {
      if (loaded) localStorage.setItem(TOKEN_STORAGE_KEY, token)
      else if (localStorage.getItem(TOKEN_STORAGE_KEY) === token)
        localStorage.removeItem(TOKEN_STORAGE_KEY)
    } catch {
      // Storage blocked (private browsing).
    }
  }, [preview, query.isSuccess, loaded, token])

  // Open in the language the couple chose for this invitation, unless the
  // visitor picked one on this device.
  const invitationLang = loaded?.invitation.lang ?? null
  useEffect(() => {
    if (invitationLang && !chosen) adopt(invitationLang)
  }, [invitationLang, chosen, adopt])

  const actions = useMemo<Actions>(() => {
    const update = (change: (inv: Invitation) => Invitation) =>
      queryClient.setQueryData<api.LoadedInvitation | null>(queryKey, (old) =>
        old ? { ...old, invitation: change(old.invitation) } : old,
      )

    return {
      submitRsvp: async (input) => {
        try {
          const { table, ...saved } = await api.submitRsvp(token, input)
          // The database seats Yaoundé guests (or frees the seat) and
          // publishes the wish when auto-publish is on: mirror both.
          update((inv) => {
            const others = inv.wishes.filter((w) => !w.mine)
            const own: Wish[] =
              saved.message && saved.message_status === 'approved'
                ? [{ id: 'own', author: inv.name, message: saved.message, created_at: new Date().toISOString(), mine: true, status: 'approved' }]
                : []
            return { ...inv, rsvp: saved, table: table ?? null, wishes: [...own, ...others] }
          })
        } catch (err) {
          if (err instanceof api.GuestError && err.code === 'rsvp_closed')
            update((inv) => ({ ...inv, rsvp_open: false }))
          throw err
        }
      },
      announceDonation: (input) => api.announceDonation(token, input),
      createRapaOrder: async (input) => {
        const order = await api.createRapaOrder(token, input)
        update((inv) => ({ ...inv, rapa_orders: [order, ...inv.rapa_orders] }))
        return order
      },
      sendRapaProof: async (order, file) => {
        await api.sendRapaProof(token, order, file)
        update((inv) => ({
          ...inv,
          rapa_orders: inv.rapa_orders.map((o) =>
            o.id === order.id ? { ...o, has_proof: true, proof_key: null } : o,
          ),
        }))
      },
    }
  }, [queryClient, queryKey, token])

  let state: InvitationState
  if (query.isPending) state = { status: 'loading' }
  else if (query.isError)
    state = { status: 'error', error: query.error, retry: () => query.refetch() }
  else if (!loaded) state = { status: 'invalid' }
  else state = { status: 'ready', token, preview, ...loaded, actions }

  return <InvitationContext.Provider value={state}>{children}</InvitationContext.Provider>
}

// eslint-disable-next-line react/only-export-components -- hooks belong with their provider
export function useInvitationState(): InvitationState {
  const state = useContext(InvitationContext)
  if (!state) throw new Error('useInvitationState must be used inside <InvitationProvider>')
  return state
}

// eslint-disable-next-line react/only-export-components -- hooks belong with their provider
export function useInvitation() {
  const state = useInvitationState()
  if (state.status !== 'ready') throw new Error('useInvitation used before the invitation loaded')
  return state
}
