-- =============================================================================
-- Round 3:
--   * an invitation is for one person or a couple (1 or 2 places);
--   * the couple can hold seats back on a table;
--   * wishes are published straight away (the couple can hide them);
--   * dress-code colour swatches;
--   * the landing photo's original and crop, so it can be re-framed later.
-- Nothing is deleted; existing links keep working.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Places: 1 for an individual, 2 for a couple
-- -----------------------------------------------------------------------------
-- Remember what older invitations allowed, so the couple can review them.
alter table public.guests add column legacy_places int;

update public.guests
set legacy_places = max_attendees
where kind = 'individual' and max_attendees > 1;

create or replace function private.guests_normalize()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.kind = 'couple' then
    new.max_attendees := 2;
  else
    new.max_attendees := 1;
    new.partner_name := null;
    new.partner_phone := null;
    new.partner_invite_sent_at := null;
  end if;
  return new;
end;
$$;

-- An accepted reply can't count more people than the invitation now allows.
update public.rsvps r
set attendees = 1
from public.guests g
where g.id = r.guest_id and g.kind = 'individual' and r.attending and r.attendees > 1;

-- Applies the trigger above to every row (individuals become 1 place).
update public.guests set max_attendees = 1 where kind = 'individual' and max_attendees <> 1;

-- -----------------------------------------------------------------------------
-- Held seats: counted as taken by every capacity check
-- -----------------------------------------------------------------------------
alter table public.tables
  add column held_seats int not null default 0 check (held_seats >= 0 and held_seats <= 60),
  add column held_note text not null default '' check (char_length(held_note) <= 120);

create or replace function private.used_seats(p_table uuid)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select (
    coalesce((select sum(private.seats_of(g))
              from public.guests g
              where g.table_id = p_table and g.deleted_at is null), 0)
    + coalesce((select t.held_seats from public.tables t where t.id = p_table), 0)
  )::int;
$$;

-- Shrinking a table or holding more seats can't push it over capacity.
create or replace function private.tables_check_capacity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.capacity < old.capacity or new.held_seats > old.held_seats then
    perform private.lock_seating();
    if private.used_seats(new.id) > new.capacity then
      raise exception 'capacity_below_occupancy';
    end if;
  end if;
  return null;
end;
$$;
drop trigger tables_check_capacity on public.tables;
create trigger tables_check_capacity after update of capacity, held_seats on public.tables
  for each row execute function private.tables_check_capacity();

-- A new table can't hold more seats than it has.
alter table public.tables add constraint tables_held_within_capacity check (held_seats <= capacity);

-- -----------------------------------------------------------------------------
-- Wishes: published straight away unless the couple turns this off
-- -----------------------------------------------------------------------------
alter table public.settings alter column wishes_auto_publish set default true;
update public.settings set wishes_auto_publish = true;
update public.wishes set status = 'approved' where status = 'pending';

-- A wish the couple hid stays out of sight when its author rewrites it: it
-- comes back "to approve" instead of being published again automatically.
create or replace function private.wishes_keep_hidden()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status = 'hidden' and new.message is distinct from old.message
     and new.status = 'approved' and not public.is_admin() then
    new.status := 'pending';
  end if;
  return new;
end;
$$;

create trigger wishes_keep_hidden
  before update of message on public.wishes
  for each row execute function private.wishes_keep_hidden();

-- -----------------------------------------------------------------------------
-- Dress-code colours (shown as swatches on the invitation)
-- -----------------------------------------------------------------------------
alter table public.settings
  add column dress_colours jsonb not null default
    '[{"hex":"#4b2377","name_fr":"Violet","name_en":"Purple"},
      {"hex":"#c9a227","name_fr":"Or","name_en":"Gold"},
      {"hex":"#fffdf8","name_fr":"Ivoire","name_en":"Ivory"}]'::jsonb
    check (jsonb_typeof(dress_colours) = 'array' and jsonb_array_length(dress_colours) <= 8);

-- -----------------------------------------------------------------------------
-- Landing photo sources: the original file and the chosen framing, so the
-- couple can re-frame later. Studio only: never part of the invitation.
-- -----------------------------------------------------------------------------
create table public.photo_sources (
  slot text primary key check (slot in ('hero', 'hero_mobile')),
  original_path text not null,
  width int,
  height int,
  crop jsonb not null default '{"u":0.5,"v":0.5,"zoom":1}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.photo_sources enable row level security;
create policy "couple manages photo sources" on public.photo_sources
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on public.photo_sources from anon;
grant select, insert, update, delete on public.photo_sources to authenticated;

-- -----------------------------------------------------------------------------
-- guest_list: add legacy_places (the view lists columns explicitly)
-- -----------------------------------------------------------------------------
drop view public.guest_list;
create view public.guest_list
with (security_invoker = true)
as
select
  g.id,
  g.token,
  g.kind,
  g.name,
  g.partner_name,
  private.display_name(g) as display_name,
  g.phone,
  g.partner_phone,
  g.lang,
  g.scope,
  g.max_attendees,
  g.legacy_places,
  g.table_id,
  t.name as table_name,
  g.invite_sent_at,
  g.partner_invite_sent_at,
  g.open_count,
  g.first_opened_at,
  g.last_opened_at,
  g.created_at,
  g.deleted_at,
  r.attending,
  r.attendees,
  r.attend_traditional,
  r.attend_yaounde,
  r.main_present,
  r.partner_present,
  r.responded_at,
  w.message as rsvp_message,
  w.status as rsvp_message_status,
  private.seats_of(g) as seats
from public.guests g
left join public.tables t on t.id = g.table_id
left join public.rsvps r on r.guest_id = g.id
left join public.wishes w on w.guest_id = g.id and w.source = 'rsvp';
revoke all on public.guest_list from anon;
grant select on public.guest_list to authenticated;
