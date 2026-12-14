-- =============================================================================
-- Migration 4: studio functions (the couple only)
--
-- Each starts with private.require_admin(). Plain edits (events, gifts,
-- texts, order status…) go straight to the tables through the admin RLS
-- policies; these functions cover what needs several steps at once.
-- =============================================================================

create function public.dashboard_stats()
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


create function public.mark_invite_sent(p_guest_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  update public.guests set invite_sent_at = coalesce(invite_sent_at, now()) where id = p_guest_id;
end;
$$;

-- A new link for a guest; the old one stops working immediately.
create function public.regenerate_token(p_guest_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  t text;
begin
  perform private.require_admin();
  update public.guests set token = private.new_token() where id = p_guest_id returning token into t;
  if t is null then
    raise exception 'guest_not_found';
  end if;
  return t;
end;
$$;

create function public.restore_guest(p_guest_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  update public.guests set deleted_at = null
   where id = p_guest_id and deleted_at is not null;
  return found;
end;
$$;


-- -----------------------------------------------------------------------------
-- Seating
-- -----------------------------------------------------------------------------
create function public.assign_table(p_guest_id uuid, p_table_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  update public.guests set table_id = p_table_id
   where id = p_guest_id and deleted_at is null;
  if not found then
    raise exception 'guest_not_found';
  end if;
end;
$$;

-- Seat every accepted guest still without a table, earliest replies first,
-- at the fullest table that still fits their whole party.
create function public.seat_waiting()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  w record;
  target uuid;
  seated int := 0;
begin
  perform private.require_admin();
  perform private.lock_seating();
  for w in
    select g.id, r.attendees
    from public.guests g
    join public.rsvps r on r.guest_id = g.id and r.attending
    where g.deleted_at is null and g.table_id is null
    order by r.responded_at
  loop
    select t.id into target
    from public.tables t
    where t.capacity - private.used_seats(t.id) >= w.attendees
    order by private.used_seats(t.id) desc, t.sort, t.name
    limit 1;
    if target is not null then
      update public.guests set table_id = target where id = w.id;
      seated := seated + 1;
    end if;
  end loop;
  return seated;
end;
$$;


-- -----------------------------------------------------------------------------
-- import_guests: preview (p_apply = false) or apply a spreadsheet.
-- Rows: {name, phone?, max_attendees?, scope?}. A row matches an active
-- guest by phone, or by name when it has no phone.
-- -----------------------------------------------------------------------------
create function public.import_guests(
  p_rows jsonb,
  p_apply boolean default false,
  p_remove_missing boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  summary jsonb;
begin
  perform private.require_admin();
  if jsonb_typeof(p_rows) is distinct from 'array' then
    raise exception 'rows_must_be_array';
  end if;

  create temp table pg_temp.import_rows on commit drop as
  select
    ord::int as row_number,
    trim(r ->> 'name') as name,
    nullif(regexp_replace(coalesce(r ->> 'phone', ''), '\D', '', 'g'), '') as phone,
    r ? 'max_attendees' as max_given,
    case when r ? 'max_attendees' then (r ->> 'max_attendees')::int end as max_attendees,
    r ? 'scope' as scope_given,
    case when r ? 'scope' then r ->> 'scope' end as scope,
    null::uuid as guest_id
  from jsonb_array_elements(p_rows) with ordinality as x(r, ord);

  if exists (select 1 from pg_temp.import_rows where name is null or length(name) not between 1 and 120) then
    raise exception 'invalid_name';
  end if;
  if exists (select 1 from pg_temp.import_rows where phone is not null and phone !~ '^[0-9]{8,15}$') then
    raise exception 'invalid_phone';
  end if;
  if exists (select 1 from pg_temp.import_rows where max_given and (max_attendees is null or max_attendees not between 1 and 20)) then
    raise exception 'invalid_max_attendees';
  end if;
  if exists (select 1 from pg_temp.import_rows where scope_given and scope not in ('all', 'traditional', 'yaounde')) then
    raise exception 'invalid_scope';
  end if;

  update pg_temp.import_rows i
     set guest_id = (
       select g.id from public.guests g
       where g.deleted_at is null
         and ((i.phone is not null and g.phone = i.phone)
              or (i.phone is null and lower(g.name) = lower(i.name)))
       order by g.created_at
       limit 1
     )
   where true;

  select jsonb_build_object(
    'added', coalesce((
      select jsonb_agg(jsonb_build_object('name', i.name, 'phone', i.phone,
               'max_attendees', coalesce(i.max_attendees, 1)) order by i.row_number)
      from pg_temp.import_rows i where i.guest_id is null
    ), '[]'::jsonb),
    'changed', coalesce((
      select jsonb_agg(jsonb_build_object('id', g.id, 'name', i.name, 'old_name', g.name,
               'phone', coalesce(i.phone, g.phone), 'old_phone', g.phone,
               'max_attendees', coalesce(i.max_attendees, g.max_attendees),
               'old_max_attendees', g.max_attendees) order by i.row_number)
      from pg_temp.import_rows i join public.guests g on g.id = i.guest_id
      where g.name <> i.name
         or g.phone is distinct from coalesce(i.phone, g.phone)
         or (i.max_given and g.max_attendees <> i.max_attendees)
         or (i.scope_given and g.scope <> i.scope)
    ), '[]'::jsonb),
    'missing', coalesce((
      select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'phone', g.phone) order by g.name)
      from public.guests g
      where g.deleted_at is null
        and not exists (select 1 from pg_temp.import_rows i where i.guest_id = g.id)
    ), '[]'::jsonb),
    'unchanged', (
      select count(*) from pg_temp.import_rows i join public.guests g on g.id = i.guest_id
      where g.name = i.name
        and g.phone is not distinct from coalesce(i.phone, g.phone)
        and not (i.max_given and g.max_attendees <> i.max_attendees)
        and not (i.scope_given and g.scope <> i.scope)
    )
  ) into summary;

  if p_apply then
    if p_remove_missing then
      update public.guests g set deleted_at = now()
       where g.deleted_at is null
         and not exists (select 1 from pg_temp.import_rows i where i.guest_id = g.id);
    end if;

    insert into public.guests (name, phone, max_attendees, scope)
    select i.name, i.phone, coalesce(i.max_attendees, 1), coalesce(i.scope, 'all')
      from pg_temp.import_rows i where i.guest_id is null
     order by i.row_number;

    update public.guests g
       set name = i.name,
           phone = coalesce(i.phone, g.phone),
           max_attendees = case when i.max_given then i.max_attendees else g.max_attendees end,
           scope = case when i.scope_given then i.scope else g.scope end
      from pg_temp.import_rows i
     where g.id = i.guest_id;
  end if;

  return summary;
end;
$$;


revoke execute on function
  public.dashboard_stats(),
  public.mark_invite_sent(uuid),
  public.regenerate_token(uuid),
  public.restore_guest(uuid),
  public.assign_table(uuid, uuid),
  public.seat_waiting(),
  public.import_guests(jsonb, boolean, boolean)
from public, anon;

grant execute on function
  public.dashboard_stats(),
  public.mark_invite_sent(uuid),
  public.regenerate_token(uuid),
  public.restore_guest(uuid),
  public.assign_table(uuid, uuid),
  public.seat_waiting(),
  public.import_guests(jsonb, boolean, boolean)
to authenticated;
