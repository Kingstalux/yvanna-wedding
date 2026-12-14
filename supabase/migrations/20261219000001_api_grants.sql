-- Explicit API privileges.
--
-- Earlier migrations relied on Supabase's default privileges, which give the
-- API roles access to every new table and function in `public`. Projects
-- created with "automatically expose new tables" turned off do not have those
-- defaults: there, the signed-in couple got "permission denied" everywhere.
-- This grants exactly what the app was built and tested with, whatever the
-- project's defaults. Row Level Security still decides which rows anyone sees.

grant usage on schema public to anon, authenticated;

-- The studio (signed-in couple): tables through RLS policies that require
-- public.is_admin(). Guests (anon) get no table access at all.
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke insert, update, delete on public.guest_list from authenticated;
grant usage, select on all sequences in schema public to authenticated;
revoke all on all tables in schema public from anon;

-- Functions: guests act only through these token-checked functions.
do $$
declare
  f record;
  guest text[] := array[
    'announce_donation', 'attach_rapa_proof', 'cancel_gift_reservation',
    'create_rapa_order', 'get_invitation', 'get_registry', 'is_admin',
    'reserve_gift', 'submit_rsvp'
  ];
  studio text[] := array[
    'assign_table', 'dashboard_stats', 'import_guests', 'mark_invite_sent',
    'regenerate_token', 'restore_guest', 'seat_waiting'
  ];
begin
  for f in
    select p.oid::regprocedure as sig, p.proname as name
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = any (guest || studio)
  loop
    execute format('revoke execute on function %s from public', f.sig);
    if f.name = any (guest) then
      execute format('grant execute on function %s to anon, authenticated', f.sig);
    else
      execute format('revoke execute on function %s from anon', f.sig);
      execute format('grant execute on function %s to authenticated', f.sig);
    end if;
  end loop;
end $$;
