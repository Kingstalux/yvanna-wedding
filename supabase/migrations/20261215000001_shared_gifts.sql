-- =============================================================================
-- Migration 7: shared gift reservations
--
-- The couple's decision: any number of guests may reserve the same gift, and a
-- guest may reserve as many gifts as they like. Guests see how many people
-- reserved each gift (never who; the names stay in the studio).
--
--  - reserve_gift: no row lock, no "gift_taken", no 5-gift cap. The primary
--    key (gift_id, guest_id) still keeps one reservation per guest per gift,
--    so a double tap is harmless.
--  - get_registry: no "quantity" any more; "taken" = number of active guests
--    who reserved the gift.
--  - registry_gifts.quantity is dropped.
--  - dashboard_stats: adds "gift_reservations" (total reservations).
-- =============================================================================

create or replace function public.reserve_gift(p_token text, p_gift_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.guests;
begin
  g := private.guest_for_token(p_token);
  if g.id is null then
    raise exception 'invalid_token';
  end if;
  if not (select show_gifts from public.settings) then
    raise exception 'gift_not_found';
  end if;
  if not exists (select 1 from public.registry_gifts where id = p_gift_id and available) then
    raise exception 'gift_not_found';
  end if;

  insert into public.gift_reservations (gift_id, guest_id) values (p_gift_id, g.id)
  on conflict do nothing;
end;
$$;

create or replace function public.get_registry(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  g public.guests;
begin
  g := private.guest_for_token(p_token);
  if g.id is null then
    raise exception 'invalid_token';
  end if;
  if not (select show_gifts from public.settings) then
    return '[]'::jsonb;
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', x.id,
             'title_fr', x.title_fr, 'title_en', x.title_en,
             'description_fr', x.description_fr, 'description_en', x.description_en,
             'photo_path', x.photo_path,
             'category_id', c.id, 'category_fr', c.name_fr, 'category_en', c.name_en,
             'category_sort', c.sort,
             'taken', (select count(*) from public.gift_reservations r
                       join public.guests rg on rg.id = r.guest_id and rg.deleted_at is null
                       where r.gift_id = x.id),
             'mine', exists (select 1 from public.gift_reservations r
                             where r.gift_id = x.id and r.guest_id = g.id)
           ) order by c.sort nulls last, x.sort, x.created_at)
    from public.registry_gifts x
    left join public.gift_categories c on c.id = x.category_id
    where x.available
       or exists (select 1 from public.gift_reservations r where r.gift_id = x.id and r.guest_id = g.id)
  ), '[]'::jsonb);
end;
$$;

alter table public.registry_gifts drop column quantity;

create or replace function public.dashboard_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  return (
    with g as (
      select g.*, r.attending, r.attendees
      from public.guests g
      left join public.rsvps r on r.guest_id = g.id
      where g.deleted_at is null
    )
    select jsonb_build_object(
      'invitations', (select count(*) from g),
      'invited_people', (select coalesce(sum(max_attendees), 0) from g),
      'sent', (select count(*) from g where invite_sent_at is not null),
      'opened', (select count(*) from g where first_opened_at is not null),
      'accepted', (select count(*) from g where attending),
      'declined', (select count(*) from g where attending = false),
      'pending', (select count(*) from g where attending is null),
      'confirmed_people', (select coalesce(sum(attendees), 0) from g where attending),
      'seated_invitations', (select count(*) from g where table_id is not null),
      'tables', (select count(*) from public.tables),
      'tables_used', (select count(distinct table_id) from g where table_id is not null),
      'gifts', (select count(*) from public.registry_gifts),
      'gifts_reserved', (select count(distinct r.gift_id) from public.gift_reservations r
                         join g on g.id = r.guest_id),
      'gift_reservations', (select count(*) from public.gift_reservations r
                            join g on g.id = r.guest_id),
      'wishes_pending', (select count(*) from public.wishes where status = 'pending'),
      'rapa_orders', (select count(*) from public.rapa_orders),
      'rapa_orders_pending', (select count(*) from public.rapa_orders where status = 'pending'),
      'rapa_orders_verified', (select count(*) from public.rapa_orders where status = 'verified'),
      'rapa_units', (select coalesce(sum(quantity), 0) from public.rapa_orders where status <> 'rejected'),
      'rapa_units_verified', (select coalesce(sum(quantity), 0) from public.rapa_orders where status = 'verified'),
      'rapa_amount_verified', (select coalesce(sum(total), 0) from public.rapa_orders where status = 'verified')
    )
  );
end;
$$;
