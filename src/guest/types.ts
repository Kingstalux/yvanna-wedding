import type { RapaOptionGroup } from '../lib/rapa'
import type { Lang } from '../lib/time'

/* The shapes the guest pages work with (built in api.ts from get_invitation). */

export type Settings = {
  first_name: string
  second_name: string
  countdown_at: string
  rsvp_deadline: string | null
  close_replies: boolean

  hero_url: string | null
  /** The phone version of the hero; null = the desktop one is used. */
  hero_mobile_url: string | null

  intro_fr: string
  intro_en: string
  letter_fr: string
  letter_en: string
  dress_fr: string
  dress_en: string
  /** The wedding colours, shown as swatches. */
  dress_colours: { hex: string; name_fr: string; name_en: string }[]
  /** The dress for each wedding day. */
  dress_traditional_fr: string
  dress_traditional_en: string
  dress_yaounde_fr: string
  dress_yaounde_en: string

  music_url: string | null
  music_title: string
  music_enabled: boolean

  pay_holder: string
  pay_number_1: string | null
  pay_provider_1: PayProvider | null
  pay_number_2: string | null
  pay_provider_2: PayProvider | null

  rapa_enabled: boolean
  rapa_price: number
  rapa_max_qty: number
  rapa_name_fr: string
  rapa_name_en: string
  rapa_description_fr: string
  rapa_description_en: string
  rapa_image_url: string | null
  rapa_options: RapaOptionGroup[]

  show_intro: boolean
  show_story: boolean
  show_programme: boolean
  show_rapa: boolean
  show_gallery: boolean
  show_letter: boolean
  show_gifts: boolean
  show_dress: boolean
  show_table: boolean
  show_tablemates: boolean
  show_rsvp: boolean
  show_wishes: boolean
  show_donation: boolean
  wishes_auto_publish: boolean

  theme: { purple?: string; gold?: string; ivory?: string }
}

export type PayProvider = 'mtn' | 'orange'

export type EventKind = 'traditional' | 'civil' | 'church' | 'reception' | 'party' | 'other'
export type DayGroup = 'traditional' | 'yaounde'

export type WeddingEvent = {
  id: string
  kind: EventKind
  day_group: DayGroup
  title_fr: string
  title_en: string
  description_fr: string
  description_en: string
  dress_fr: string
  dress_en: string
  starts_at: string
  time_tbc: boolean
  venue: string
  city: string
  maps_query: string
}

export type StoryChapter = {
  id: string
  title_fr: string
  title_en: string
  date_label_fr: string
  date_label_en: string
  body_fr: string
  body_en: string
  photo_url: string | null
}

export type GalleryPhoto = {
  id: string
  url: string
  width: number | null
  height: number | null
  caption_fr: string
  caption_en: string
}

export type Rsvp = {
  attending: boolean
  attendees: number
  attend_traditional: boolean
  attend_yaounde: boolean
  /** Couples only: whether each person is coming. */
  main_present: boolean | null
  partner_present: boolean | null
  responded_at?: string
  /** The wish sent with the reply, and whether the couple published it. */
  message: string | null
  message_status: WishStatus | null
}

export type WishStatus = 'pending' | 'approved' | 'hidden'
export type Wish = {
  id: string
  author: string
  message: string
  created_at: string
  mine: boolean
  status: WishStatus
}

export type RapaOrderStatus = 'pending' | 'verified' | 'rejected'
export type RapaOrder = {
  id: string
  created_at: string
  customer_name: string
  quantity: number
  options: Record<string, string>
  unit_price: number
  total: number
  payment_number: string
  status: RapaOrderStatus
  has_proof: boolean
  /** Present for a short while when no proof was sent yet: allows a retry. */
  proof_key: string | null
}

export type RegistryGift = {
  id: string
  title_fr: string
  title_en: string
  description_fr: string
  description_en: string
  photo_url: string | null
  category_id: string | null
  category_fr: string | null
  category_en: string | null
  /** How many guests reserved it (the guest included). */
  taken: number
  mine: boolean
}

export type Scope = 'all' | 'traditional' | 'yaounde'

export type Invitation = {
  /** "Jean Dupont & Marie Dupont" for a couple. */
  name: string
  kind: 'individual' | 'couple'
  first_name: string
  partner_name: string | null
  lang: Lang
  max_attendees: number
  scope: Scope
  rsvp: Rsvp | null
  rsvp_open: boolean
  table: { name: string; mates: string[] } | null
  wishes: Wish[]
  rapa_orders: RapaOrder[]
}

export type PublicContent = {
  settings: Settings
  events: WeddingEvent[]
  story: StoryChapter[]
  gallery: GalleryPhoto[]
  /** The couple's photos chosen for the introduction (up to 3). */
  introPhotos: GalleryPhoto[]
  registryCount: number
}
