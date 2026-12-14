import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Database } from '../lib/database.types'
import { supabase } from '../lib/supabase'
import { UploadError } from '../lib/upload'
import { st, type StudioKey } from './i18n'

/*
 * Studio data. The couple reads and writes tables directly: RLS lets these
 * requests through because is_admin() is true for their account.
 * Every query key starts with 'admin', so signing out clears all of it.
 */

type Tables = Database['public']['Tables']
export type TableName = keyof Tables
export type Row<T extends TableName> = Tables[T]['Row']
export type Insert<T extends TableName> = Tables[T]['Insert']
export type Update<T extends TableName> = Tables[T]['Update']

export type SettingsRow = Row<'settings'>
export type SettingsPatch = Update<'settings'>

export const settingsKey = ['admin', 'settings'] as const

export function useSettings() {
  return useQuery({
    queryKey: settingsKey,
    queryFn: async () => {
      const { data, error } = await supabase.from('settings').select('*').single()
      if (error) throw error
      return data
    },
  })
}

export function useUpdateSettings() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (patch: SettingsPatch) => {
      const { data, error } = await supabase
        .from('settings')
        .update(patch)
        .eq('id', true)
        .select()
        .single()
      if (error) throw error
      return data
    },
    onSuccess: (row) => {
      queryClient.setQueryData(settingsKey, row)
      queryClient.invalidateQueries({ queryKey: ['admin', 'stats'] })
    },
  })
}

/**
 * A whole table, ordered. `key` doubles as the cache key under 'admin'.
 * Loosely typed on purpose: table names are passed as strings.
 */
export function useRows<T extends TableName>(
  table: T,
  order: Array<[column: string, ascending?: boolean]> = [['created_at']],
  select = '*',
) {
  return useQuery({
    queryKey: ['admin', table, select],
    queryFn: async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let q: any = supabase.from(table).select(select)
      for (const [col, asc = true] of order) q = q.order(col, { ascending: asc })
      const { data, error } = await q
      if (error) throw error
      return data as Row<T>[]
    },
  })
}

/** Insert / update / delete on a table, refreshing every studio query afterwards. */
export function useTableActions<T extends TableName>(table: T) {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin'] })
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const from = () => supabase.from(table) as any
  const insert = useMutation({
    mutationFn: async (row: Insert<T>) => {
      const { data, error } = await from().insert(row).select().single()
      if (error) throw error
      return data as Row<T>
    },
    onSettled: refresh,
  })
  const update = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Update<T> }) => {
      const { error } = await from().update(patch).eq('id', id)
      if (error) throw error
    },
    onSettled: refresh,
  })
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await from().delete().eq('id', id)
      if (error) throw error
    },
    onSettled: refresh,
  })
  return { insert, update, remove, refresh }
}

export type Stats = {
  invitations: number
  couples: number
  invited_people: number
  sent: number
  opened: number
  accepted: number
  declined: number
  pending: number
  confirmed_people: number
  people_traditional: number
  people_yaounde: number
  seated_invitations: number
  tables: number
  tables_used: number
  gifts: number
  gifts_reserved: number
  gift_reservations: number
  donations: number
  donations_unreceived: number
  wishes_pending: number
  rapa_orders: number
  rapa_orders_pending: number
  rapa_orders_verified: number
  rapa_units: number
  rapa_units_verified: number
  rapa_amount_verified: number
}

export function useStats() {
  return useQuery({
    queryKey: ['admin', 'stats'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('dashboard_stats')
      if (error) throw error
      return data as unknown as Stats
    },
  })
}

export type GuestListRow = Database['public']['Views']['guest_list']['Row']

export function useGuestList() {
  return useQuery({
    queryKey: ['admin', 'guest_list'],
    queryFn: async () => {
      const { data, error } = await supabase.from('guest_list').select('*').order('name')
      if (error) throw error
      return data
    },
  })
}

/** Runs an RPC and refreshes the studio. */
export function useRpc<A extends Record<string, unknown>, R = unknown>(
  fn: (args: A) => PromiseLike<{ data: unknown; error: { message: string } | null }>,
) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (args: A) => {
      const { data, error } = await fn(args)
      if (error) throw error
      return data as R
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['admin'] }),
  })
}

/** A guest link the couple can use to preview the site (visits aren't counted). */
export function usePreviewLink() {
  return useQuery({
    queryKey: ['admin', 'preview-token'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('guests')
        .select('token')
        .is('deleted_at', null)
        .order('created_at')
        .limit(1)
        .maybeSingle()
      if (error) throw error
      return data ? `/i/${encodeURIComponent(data.token)}?preview=1` : null
    },
  })
}

/** Turns a Supabase/Postgres error (or an upload error) into a sentence for the couple, in the studio language. */
export function studioErrorMessage(err: unknown): string {
  if (err instanceof UploadError) return st(`upload.${err.code}`, { detail: err.detail })
  const message =
    err instanceof Error ? err.message : String((err as { message?: string })?.message ?? err)
  const map: Array<[RegExp, StudioKey]> = [
    [/failed to fetch|network/i, 'errors.network'],
    [/table_full/, 'errors.tableFull'],
    [/capacity_below_occupancy|tables_held_within_capacity/, 'errors.capacityBelowOccupancy'],
    [/not_attending_yaounde/, 'errors.notAttendingYaounde'],
    [/not_attending/, 'errors.notAttending'],
    [/tables_name_key|duplicate key.*tables/, 'errors.tableName'],
    [/gift_categories_name_key/, 'errors.categoryName'],
    [/guests_phone_check|phone/, 'errors.phone'],
    [/invalid_name/, 'errors.invalidName'],
    [/invalid_max_attendees/, 'errors.invalidMaxAttendees'],
    [/invalid_scope/, 'errors.invalidScope'],
    [/violates check constraint/, 'errors.checkConstraint'],
    [/foreign key/, 'errors.foreignKey'],
    [/JWT|not_authorized|permission denied/i, 'errors.session'],
  ]
  const key = map.find(([re]) => re.test(message))?.[1]
  return key ? st(key) : message
}
