-- =============================================================================
-- Migration 2: Row Level Security
--
--   • The couple (a signed-in account listed in `admins`) manages everything.
--   • Everyone else gets NOTHING from the tables directly. Guests receive the
--     wedding content, and act, only through the token functions of
--     migration 3. A stranger with the public key learns nothing.
-- =============================================================================

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;
grant execute on function public.is_admin() to anon, authenticated;

-- Raises for anyone but the couple. Every studio function calls it first.
create function private.require_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
end;
$$;

create policy "couple reads settings" on public.settings
  for select to authenticated using (public.is_admin());
create policy "couple updates settings" on public.settings
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "couple manages events" on public.events
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "couple manages tables" on public.tables
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "couple manages guests" on public.guests
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "couple manages rsvps" on public.rsvps
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "couple manages story" on public.story_chapters
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "couple manages gallery" on public.gallery_photos
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "couple manages gift categories" on public.gift_categories
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "couple manages gifts" on public.registry_gifts
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "couple manages gift reservations" on public.gift_reservations
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "couple manages wishes" on public.wishes
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "couple manages rapa orders" on public.rapa_orders
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- A signed-in account may see whether it is itself an admin.
create policy "accounts see their own admin row" on public.admins
  for select to authenticated using (user_id = (select auth.uid()));

-- Belt and braces: anonymous visitors hold no table privileges at all.
revoke all on all tables in schema public from anon;
