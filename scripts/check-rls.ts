/*
 * Security check: behaves like a stranger who only has the public key
 * (anyone can find it in the website's JavaScript) and tries to get at
 * private data or do what only the couple may do.
 *
 *   npm run check:rls        → local database (.env.local), plus guest checks
 *                               using the seeded test invitations
 *   npm run check:rls:prod   → production (.env.production.local): only the
 *                               "stranger" checks, nothing is written
 *
 * Exits with code 1 if anything is exposed.
 */
import { createClient } from '@supabase/supabase-js'
import type { Database } from '../src/lib/database.types'

const url = process.env.VITE_SUPABASE_URL
const key = process.env.VITE_SUPABASE_ANON_KEY
const testToken = process.env.RLS_TEST_TOKEN // only set locally, where test guests exist
const secondToken = process.env.RLS_TEST_TOKEN_2 ?? 'demo-ami'

if (!url || !key) {
  console.error('Missing VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY')
  process.exit(1)
}

const anon = createClient<Database>(url, key, { auth: { persistSession: false } })
let failures = 0

function report(ok: boolean, label: string, detail = '') {
  if (!ok) failures++
  console.log(`${ok ? '✓' : '✗'} ${label}${detail ? `  (${detail})` : ''}`)
}

/** Calls an RPC by name, bypassing the generated types (some calls are deliberately wrong). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const rpc = (fn: string, args: Record<string, unknown> = {}) => (anon.rpc as any)(fn, args)

console.log(`Checking ${url} as an anonymous visitor\n`)

// 1. No table or view can be read directly.
const tables = [
  'settings',
  'events',
  'tables',
  'guests',
  'rsvps',
  'story_chapters',
  'gallery_photos',
  'gift_categories',
  'registry_gifts',
  'gift_reservations',
  'wishes',
  'rapa_orders',
  'gift_donations',
  'admins',
  'photo_sources',
  'guest_list',
] as const
for (const table of tables) {
  const { data, error } = await anon.from(table).select('*').limit(5)
  const rows = data?.length ?? 0
  report(rows === 0, `cannot read ${table}`, error ? error.message : `${rows} rows`)
}

// 2. Nothing can be written directly.
{
  const { error } = await anon.from('guests').insert({ name: 'Intruder' })
  report(Boolean(error), 'cannot add a guest', error?.message ?? 'INSERT SUCCEEDED')
}
{
  const { data } = await anon.from('rapa_orders').update({ status: 'verified' }).neq('status', 'x').select('id')
  report(!data?.length, 'cannot mark a Rapa order as paid', `${data?.length ?? 0} rows changed`)
}
{
  const { data } = await anon.from('wishes').update({ status: 'approved' }).neq('status', 'x').select('id')
  report(!data?.length, 'cannot approve guest-book messages', `${data?.length ?? 0} rows changed`)
}
{
  const { data } = await anon.from('settings').update({ rapa_price: 1 }).eq('id', true).select('id')
  report(!data?.length, 'cannot change the Rapa price', `${data?.length ?? 0} rows changed`)
}
{
  const { error } = await anon.from('admins').insert({ user_id: '00000000-0000-0000-0000-000000000000' })
  report(Boolean(error), 'cannot make itself an admin', error?.message ?? 'INSERT SUCCEEDED')
}

// 3. The couple's functions refuse strangers.
const adminCalls: Array<[string, Record<string, unknown>]> = [
  ['dashboard_stats', {}],
  ['seat_waiting', {}],
  ['assign_table', { p_guest_id: '00000000-0000-0000-0000-000000000000', p_table_id: null }],
  ['import_guests', { p_rows: [], p_apply: false }],
  ['regenerate_token', { p_guest_id: '00000000-0000-0000-0000-000000000000' }],
  ['mark_invite_sent', { p_guest_id: '00000000-0000-0000-0000-000000000000' }],
  ['restore_guest', { p_guest_id: '00000000-0000-0000-0000-000000000000' }],
]
for (const [fn, args] of adminCalls) {
  const { error } = await rpc(fn, args)
  report(Boolean(error), `cannot call ${fn}`, error?.message ?? 'CALL SUCCEEDED')
}

// 4. A made-up invitation code opens nothing.
{
  const { data, error } = await rpc('get_invitation', { p_token: 'not-a-real-code' })
  report(Boolean(error) || data === null, 'an unknown invitation code opens nothing', error?.message ?? (data === null ? 'null' : 'RETURNED DATA'))
}

// 5. Storage: payment proofs are private; the media bucket is read-only.
{
  const { data } = await anon.storage.from('rapa-proofs').list('', { limit: 10 })
  report(!data?.length, 'cannot list payment proofs', `${data?.length ?? 0} entries`)
}
{
  const { error } = await anon.storage
    .from('rapa-proofs')
    .upload(`${crypto.randomUUID()}/proof.png`, new Blob(['x'], { type: 'image/png' }))
  report(Boolean(error), 'cannot upload a proof without a pending order', error?.message ?? 'UPLOAD SUCCEEDED')
}
{
  const { error } = await anon.storage
    .from('media')
    .upload(`gallery/${crypto.randomUUID()}.jpg`, new Blob(['x'], { type: 'image/jpeg' }))
  report(Boolean(error), 'cannot upload to the site’s media', error?.message ?? 'UPLOAD SUCCEEDED')
}

// 6. Guest actions, with the seeded local test invitations only.
if (testToken) {
  console.log(`\nGuest checks with test invitations “${testToken}” and “${secondToken}”\n`)

  const inv = await rpc('get_invitation', { p_token: testToken, p_preview: true })
  report(!inv.error, 'the test invitation opens', inv.error?.message ?? '')
  const max = inv.data?.guest?.max_attendees as number | undefined
  const json = JSON.stringify(inv.data ?? {})
  report(!/"token"|"phone"|partner_phone|contact_phone|wa_template|held_|original_path/.test(json), 'the invitation exposes no codes, phones, contact, templates or held seats')

  if (max) {
    const { error } = await rpc('submit_rsvp', { p_token: testToken, p_attending: true, p_attendees: max + 1, p_traditional: true, p_yaounde: true })
    report(error?.message.includes('attendees_invalid') ?? false, 'cannot reply for more people than invited', error?.message ?? 'ACCEPTED')
  }

  {
    const { error } = await rpc('create_rapa_order', {
      p_token: testToken,
      p_name: 'Test',
      p_phone: '677000000',
      p_quantity: 1,
      p_payment_number: '600000000',
    })
    report(error?.message.includes('payment_number_invalid') ?? false, 'a Rapa order to an unknown number is refused', error?.message ?? 'ACCEPTED')
  }
  {
    const { error } = await rpc('create_rapa_order', {
      p_token: testToken,
      p_name: 'Test',
      p_phone: '677000000',
      p_quantity: 1,
      p_status: 'verified',
      p_total: 1,
    })
    report(Boolean(error), 'a guest cannot set the status or price of an order', error?.message ?? 'ACCEPTED')
  }

  {
    const { error } = await rpc('post_wish', { p_token: testToken, p_author: 'Test', p_message: 'Bonjour' })
    report(Boolean(error), 'the old guest-book form is closed (wishes come with the reply)', error?.message ?? 'ACCEPTED')
  }
  {
    const { error } = await rpc('submit_rsvp', {
      p_token: testToken,
      p_attending: false,
      p_attendees: 0,
      p_message: 'Voir https://example.com',
    })
    report(error?.message.includes('links_not_allowed') ?? false, 'wishes with links are refused', error?.message ?? 'ACCEPTED')
  }
  {
    const { error } = await rpc('submit_rsvp', { p_token: testToken, p_attending: true, p_attendees: 1, p_traditional: false, p_yaounde: false })
    report(error?.message.includes('occasion_required') ?? false, 'accepting needs at least one ceremony', error?.message ?? 'ACCEPTED')
  }
  {
    const { error } = await rpc('announce_donation', { p_token: testToken, p_method: 'wave', p_amount: 1000 })
    report(error?.message.includes('method_invalid') ?? false, 'a gift of money to an unknown network is refused', error?.message ?? 'ACCEPTED')
  }

  // Gifts are shared: two guests reserving the same gift at the same moment both succeed.
  type Gift = { id: string; taken: number; mine: boolean }
  const reg = await rpc('get_registry', { p_token: testToken })
  const free = (reg.data as Gift[] | null)?.find((g) => g.taken === 0)
  if (!free) {
    report(false, 'shared gift test', 'no unreserved gift in the test data')
  } else {
    const [a, b] = await Promise.all([
      rpc('reserve_gift', { p_token: testToken, p_gift_id: free.id }),
      rpc('reserve_gift', { p_token: secondToken, p_gift_id: free.id }),
    ])
    const after = await rpc('get_registry', { p_token: testToken })
    const taken = (after.data as Gift[] | null)?.find((g) => g.id === free.id)?.taken
    report(
      !a.error && !b.error && taken === 2,
      'two guests can reserve the same gift at once, and the count shows 2',
      [a.error?.message, b.error?.message, `count ${taken}`].filter(Boolean).join(', '),
    )
    const json = JSON.stringify(after.data ?? [])
    report(!/guest_id|"name"|phone/.test(json), 'the gift list shows counts only, never who reserved')
    // Put the test data back.
    await rpc('cancel_gift_reservation', { p_token: testToken, p_gift_id: free.id })
    await rpc('cancel_gift_reservation', { p_token: secondToken, p_gift_id: free.id })
  }
}

console.log(failures ? `\n${failures} check(s) FAILED` : '\nAll checks passed')
process.exit(failures ? 1 : 0)
