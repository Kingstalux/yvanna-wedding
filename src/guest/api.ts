import type { MessageKey } from '../i18n/fr'
import { mediaUrl } from '../lib/media'
import { activeOptionGroups } from '../lib/rapa'
import { supabase } from '../lib/supabase'
import type { Lang } from '../lib/time'
import { ProofError, uploadProof } from '../lib/upload'
import type {
  GalleryPhoto,
  Invitation,
  PayProvider,
  PublicContent,
  RapaOrder,
  RegistryGift,
  Rsvp,
  Settings,
  StoryChapter,
  WeddingEvent,
  Wish,
} from './types'

/*
 * Every call the guest site makes to Supabase. Guests never touch tables
 * directly: each call is a database function (rpc) that checks the token.
 */

type RawSettings = Omit<
  Settings,
  'hero_url' | 'hero_mobile_url' | 'music_url' | 'rapa_image_url'
> & {
  hero_path: string | null
  hero_mobile_path: string | null
  music_path: string | null
  rapa_image_path: string | null
}

type RawInvitation = {
  guest: {
    name: string
    kind: Invitation['kind']
    first_name: string
    partner_name: string | null
    lang: Lang | null
    max_attendees: number
    scope: Invitation['scope']
  }
  rsvp: Rsvp | null
  rsvp_open: boolean
  table: Invitation['table']
  settings: RawSettings
  events: WeddingEvent[]
  story: Array<Omit<StoryChapter, 'photo_url'> & { photo_path: string | null }>
  gallery: RawPhoto[]
  intro_photos: RawPhoto[]
  wishes: Wish[]
  rapa_orders: RapaOrder[]
  registry_count: number
}

type RawPhoto = Omit<GalleryPhoto, 'url'> & { path: string }
const photo = ({ path, ...p }: RawPhoto): GalleryPhoto => ({ ...p, url: mediaUrl(path)! })

export type LoadedInvitation = { content: PublicContent; invitation: Invitation }

function fromRaw(raw: RawInvitation): LoadedInvitation {
  const {
    hero_path,
    hero_mobile_path,
    music_path,
    rapa_image_path,
    ...settings
  } = raw.settings
  return {
    content: {
      settings: {
        ...settings,
        rapa_options: activeOptionGroups(settings.rapa_options),
        theme: settings.theme ?? {},
        hero_url: mediaUrl(hero_path),
        hero_mobile_url: mediaUrl(hero_mobile_path),
        music_url: settings.music_enabled ? mediaUrl(music_path) : null,
        rapa_image_url: mediaUrl(rapa_image_path),
      },
      events: raw.events,
      story: raw.story.map(({ photo_path, ...c }) => ({ ...c, photo_url: mediaUrl(photo_path) })),
      gallery: raw.gallery.map(photo),
      introPhotos: (raw.intro_photos ?? []).map(photo),
      registryCount: raw.registry_count ?? 0,
    },
    invitation: {
      name: raw.guest.name,
      kind: raw.guest.kind,
      first_name: raw.guest.first_name,
      partner_name: raw.guest.partner_name,
      lang: raw.guest.lang ?? 'fr',
      max_attendees: raw.guest.max_attendees,
      scope: raw.guest.scope,
      rsvp: raw.rsvp,
      rsvp_open: raw.rsvp_open,
      table: raw.table,
      wishes: raw.wishes,
      rapa_orders: raw.rapa_orders,
    },
  }
}

// ---------- Errors -----------------------------------------------------------

const KNOWN_ERRORS = [
  'invalid_token',
  'rsvp_closed',
  'answer_required',
  'attendees_invalid',
  'occasion_required',
  'donations_closed',
  'method_invalid',
  'amount_invalid',
  'links_not_allowed',
  'message_length',
  'name_length',
  'rate_limited',
  'wishes_closed',
  'gift_not_found',
  'rapa_closed',
  'name_invalid',
  'phone_invalid',
  'quantity_invalid',
  'payment_number_invalid',
  'reference_invalid',
  'option_invalid',
  'order_not_found',
  'proof_locked',
  'proof_invalid',
  'proof_type',
  'proof_size',
  'proof_upload',
] as const

export class GuestError extends Error {
  readonly code: string
  constructor(code: string) {
    super(code)
    this.code = code
  }
}

function fail(error: { message: string } | null): never {
  const code = KNOWN_ERRORS.find((c) => error?.message === c) ?? 'generic'
  throw new GuestError(code)
}

/** The translation key for any error thrown by these calls. */
export function errorMessageKey(err: unknown): MessageKey {
  if (err instanceof GuestError && err.code !== 'generic') return `error.${err.code}` as MessageKey
  if (err instanceof ProofError) return `error.${err.message}` as MessageKey
  if (err instanceof TypeError) return 'error.network'
  return 'error.generic'
}

// ---------- Calls ------------------------------------------------------------

export async function loadInvitation(
  token: string,
  preview = false,
): Promise<LoadedInvitation | null> {
  const { data, error } = await supabase.rpc('get_invitation', {
    p_token: token,
    p_preview: preview,
  })
  if (error) fail(error)
  return data ? fromRaw(data as unknown as RawInvitation) : null
}

export type RsvpInput = {
  attending: boolean
  attendees: number
  traditional: boolean
  yaounde: boolean
  mainPresent: boolean | null
  partnerPresent: boolean | null
  message: string
}

/** The reply, the occasions and the optional wish, in one call. */
export async function submitRsvp(
  token: string,
  input: RsvpInput,
): Promise<Rsvp & { table: Invitation['table'] }> {
  const { data, error } = await supabase.rpc('submit_rsvp', {
    p_token: token,
    p_attending: input.attending,
    p_attendees: input.attending ? input.attendees : 0,
    p_traditional: input.traditional,
    p_yaounde: input.yaounde,
    p_main_present: input.mainPresent ?? undefined,
    p_partner_present: input.partnerPresent ?? undefined,
    p_message: input.message,
  })
  if (error) fail(error)
  return data as unknown as Rsvp & { table: Invitation['table'] }
}

export type DonationInput = { method: PayProvider; amount: number | null; message: string }

/** Tells the couple a gift was sent by Mobile Money. Moves no money. */
export async function announceDonation(token: string, input: DonationInput): Promise<void> {
  const { error } = await supabase.rpc('announce_donation', {
    p_token: token,
    p_method: input.method,
    p_amount: input.amount ?? undefined,
    p_message: input.message,
  })
  if (error) fail(error)
}

export async function loadRegistry(token: string): Promise<RegistryGift[]> {
  const { data, error } = await supabase.rpc('get_registry', { p_token: token })
  if (error) fail(error)
  const rows = (data ?? []) as unknown as Array<
    Omit<RegistryGift, 'photo_url'> & { photo_path: string | null }
  >
  return rows.map(({ photo_path, ...gift }) => ({ ...gift, photo_url: mediaUrl(photo_path) }))
}

export async function reserveGift(token: string, giftId: string): Promise<void> {
  const { error } = await supabase.rpc('reserve_gift', { p_token: token, p_gift_id: giftId })
  if (error) fail(error)
}

export async function cancelGiftReservation(token: string, giftId: string): Promise<void> {
  const { error } = await supabase.rpc('cancel_gift_reservation', {
    p_token: token,
    p_gift_id: giftId,
  })
  if (error) fail(error)
}

export type RapaOrderInput = {
  name: string
  phone: string
  quantity: number
  options: Record<string, string>
  paymentNumber: string
  reference: string
}

export async function createRapaOrder(token: string, input: RapaOrderInput): Promise<RapaOrder> {
  const { data, error } = await supabase.rpc('create_rapa_order', {
    p_token: token,
    p_name: input.name,
    p_phone: input.phone,
    p_quantity: input.quantity,
    p_options: input.options,
    p_payment_number: input.paymentNumber,
    p_transaction_ref: input.reference,
  })
  if (error) fail(error)
  return data as unknown as RapaOrder
}

/** Uploads the proof into the private bucket, then records it on the order. */
export async function sendRapaProof(token: string, order: RapaOrder, file: File): Promise<void> {
  if (!order.proof_key) throw new GuestError('proof_locked')
  const path = await uploadProof(order.proof_key, file)
  const { error } = await supabase.rpc('attach_rapa_proof', {
    p_token: token,
    p_order_id: order.id,
    p_path: path,
  })
  if (error) fail(error)
}
