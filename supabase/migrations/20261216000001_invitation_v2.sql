-- =============================================================================
-- Migration: invitation v2
--
--   • Couple invitations: one invitation (one link, one token) for two people,
--     each with their own name and phone. Invitation language chosen by the
--     couple (French by default).
--   • RSVP: the guest picks the occasions (traditional wedding on 13 February,
--     Yaoundé celebrations on 20 February, or both), says who in a couple is
--     coming, and may leave a wish in the same form.
--   • Reception tables are for the 20 February: guests attending Yaoundé are
--     seated automatically; traditional-only guests take no seat.
--   • Monetary gifts: guests let the couple know they sent one (Mobile Money,
--     same numbers as the Rapa). No money moves through the site.
--   • Hero image for phones, one shared couple-photo collection, Mobile Money
--     networks as fixed values, and no public contact number.
--
-- Nothing is deleted: guests, replies, reservations, orders, wishes and links
-- all stay. Replies are back-filled from each invitation's former scope.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- Guests: individual or couple
-- -----------------------------------------------------------------------------
alter table public.guests
  add column kind text not null default 'individual' check (kind in ('individual', 'couple')),
  add column partner_name text check (length(trim(partner_name)) between 1 and 120),
  add column partner_phone text check (partner_phone ~ '^[0-9]{8,15}$'),
  add column partner_invite_sent_at timestamptz;

alter table public.guests
  add constraint guests_couple_has_partner check (kind = 'individual' or partner_name is not null);

update public.guests set lang = 'fr' where lang is null;
alter table public.guests alter column lang set default 'fr';
alter table public.guests alter column lang set not null;

-- A couple is exactly two places; an individual has no partner.
create function private.guests_normalize()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.kind = 'couple' then
    new.max_attendees := 2;
  else
    new.partner_name := null;
    new.partner_phone := null;
    new.partner_invite_sent_at := null;
  end if;
  return new;
end;
$$;
create trigger guests_normalize before insert or update on public.guests
  for each row execute function private.guests_normalize();

create function private.display_name(p_guest public.guests)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when p_guest.kind = 'couple' and p_guest.partner_name is not null
              then p_guest.name || ' & ' || p_guest.partner_name
              else p_guest.name end;
$$;


-- -----------------------------------------------------------------------------
-- Replies: occasions and who in a couple is coming
-- -----------------------------------------------------------------------------
alter table public.rsvps
  add column attend_traditional boolean,
  add column attend_yaounde boolean,
  add column main_present boolean,
  add column partner_present boolean;

-- Former replies: the invitation's scope said which occasions it covered.
update public.rsvps r
   set attend_traditional = r.attending and g.scope in ('all', 'traditional'),
       attend_yaounde     = r.attending and g.scope in ('all', 'yaounde')
  from public.guests g
 where g.id = r.guest_id;

alter table public.rsvps
  add constraint rsvps_occasion_required
  check (not attending or coalesce(attend_traditional, false) or coalesce(attend_yaounde, false));


-- -----------------------------------------------------------------------------
-- Wishes may come with the reply (one per invitation)
-- -----------------------------------------------------------------------------
alter table public.wishes
  add column source text not null default 'book' check (source in ('book', 'rsvp'));
create unique index wishes_one_rsvp_wish on public.wishes (guest_id) where source = 'rsvp';


-- -----------------------------------------------------------------------------
-- Seating: reception tables are for guests attending the Yaoundé day.
-- -----------------------------------------------------------------------------
create or replace function private.seats_of(p_guest public.guests)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_guest.deleted_at is not null then 0
    when r.guest_id is null then
      case when p_guest.scope = 'traditional' then 0 else p_guest.max_attendees end
    when r.attending and coalesce(r.attend_yaounde, true) then r.attendees
    else 0
  end
  from (select 1) one
  left join public.rsvps r on r.guest_id = p_guest.id;
$$;

create or replace function private.guests_check_table()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  cap int;
begin
  if new.table_id is null then
    return null;
  end if;
  perform private.lock_seating();
  if exists (select 1 from public.rsvps r where r.guest_id = new.id and not r.attending) then
    raise exception 'not_attending';
  end if;
  if exists (select 1 from public.rsvps r
             where r.guest_id = new.id and r.attending and not coalesce(r.attend_yaounde, true)) then
    raise exception 'not_attending_yaounde';
  end if;
  select capacity into cap from public.tables where id = new.table_id;
  if private.used_seats(new.table_id) > cap then
    raise exception 'table_full';
  end if;
  return null;
end;
$$;

-- Seats one guest at the fullest table that still fits their whole party.
-- Returns false when no table has room (the couple seats them by hand).
create function private.seat_guest(p_guest_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.guests;
  need int;
  target uuid;
begin
  perform private.lock_seating();
  select * into g from public.guests where id = p_guest_id and deleted_at is null;
  if g.id is null then
    return false;
  end if;
  need := private.seats_of(g);
  if need < 1 then
    return false;
  end if;
  select t.id into target
  from public.tables t
  where t.capacity - private.used_seats(t.id) >= need
  order by private.used_seats(t.id) desc, t.sort, t.name
  limit 1;
  if target is null then
    return false;
  end if;
  update public.guests set table_id = target where id = g.id;
  return true;
end;
$$;

-- After a reply: decline or no Yaoundé frees the seat; acceptance for
-- Yaoundé seats the guest (or re-seats them if their party no longer fits).
create or replace function private.rsvps_after_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_table uuid;
  cap int;
begin
  perform private.lock_seating();
  select table_id into current_table from public.guests where id = new.guest_id;

  if not new.attending or not coalesce(new.attend_yaounde, true) then
    if current_table is not null then
      update public.guests set table_id = null where id = new.guest_id;
    end if;
    return null;
  end if;

  if current_table is not null then
    select capacity into cap from public.tables where id = current_table;
    if private.used_seats(current_table) <= cap then
      return null;
    end if;
    update public.guests set table_id = null where id = new.guest_id;
  end if;
  perform private.seat_guest(new.guest_id);
  return null;
end;
$$;

create or replace function public.seat_waiting()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  w record;
  seated int := 0;
begin
  perform private.require_admin();
  perform private.lock_seating();
  for w in
    select g.id
    from public.guests g
    join public.rsvps r on r.guest_id = g.id and r.attending and coalesce(r.attend_yaounde, true)
    where g.deleted_at is null and g.table_id is null
    order by r.responded_at
  loop
    if private.seat_guest(w.id) then
      seated := seated + 1;
    end if;
  end loop;
  return seated;
end;
$$;


-- -----------------------------------------------------------------------------
-- Settings: phone hero, donations, fixed networks, no public contact
-- -----------------------------------------------------------------------------
alter table public.settings
  add column hero_mobile_path text,
  add column show_donation boolean not null default true;

-- Networks confirmed by the couple: 656952779 is Orange Money, 678653656 is
-- MTN Mobile Money. Set by number, never by position.
update public.settings set
  pay_provider_1 = case
    when pay_number_1 = '656952779' then 'orange'
    when pay_number_1 = '678653656' then 'mtn'
    when pay_provider_1 ilike '%orange%' then 'orange'
    when pay_provider_1 ilike '%mtn%' or pay_provider_1 ilike '%momo%' then 'mtn'
  end,
  pay_provider_2 = case
    when pay_number_2 = '656952779' then 'orange'
    when pay_number_2 = '678653656' then 'mtn'
    when pay_provider_2 ilike '%orange%' then 'orange'
    when pay_provider_2 ilike '%mtn%' or pay_provider_2 ilike '%momo%' then 'mtn'
  end;
alter table public.settings
  drop constraint if exists settings_pay_provider_1_check,
  drop constraint if exists settings_pay_provider_2_check,
  add constraint settings_pay_provider_1_check check (pay_provider_1 in ('mtn', 'orange')),
  add constraint settings_pay_provider_2_check check (pay_provider_2 in ('mtn', 'orange'));

alter table public.settings
  drop column contact_name,
  drop column contact_phone;


-- -----------------------------------------------------------------------------
-- One collection of the couple's photos. The former two introduction
-- portraits join it, marked for the introduction.
-- -----------------------------------------------------------------------------
alter table public.gallery_photos
  add column featured boolean not null default false;

insert into public.gallery_photos (path, featured, sort)
select p.path, true, p.sort
from public.settings s,
     lateral (values (s.intro_photo_1_path, -2), (s.intro_photo_2_path, -1)) as p(path, sort)
where p.path is not null
on conflict (path) do update set featured = true;

alter table public.settings
  drop column intro_photo_1_path,
  drop column intro_photo_2_path;


-- -----------------------------------------------------------------------------
-- Monetary gifts announced by guests
-- -----------------------------------------------------------------------------
create table public.gift_donations (
  id uuid primary key default gen_random_uuid(),
  guest_id uuid references public.guests (id) on delete set null,
  author_name text not null check (length(trim(author_name)) between 1 and 250),
  method text not null check (method in ('mtn', 'orange')),
  payment_number text not null check (payment_number ~ '^[0-9]{8,15}$'),
  amount int check (amount between 1 and 100000000),
  message text not null default '' check (length(message) <= 300),
  received boolean not null default false,
  created_at timestamptz not null default now()
);
create index gift_donations_guest on public.gift_donations (guest_id);
alter table public.gift_donations enable row level security;
create policy "couple manages donations" on public.gift_donations
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on public.gift_donations from anon;


-- -----------------------------------------------------------------------------
-- The studio's guest list
-- -----------------------------------------------------------------------------
drop view public.guest_list;
create view public.guest_list
with (security_invoker = true)
as
select
  g.id,
  g.kind,
  g.name,
  g.phone,
  g.partner_name,
  g.partner_phone,
  private.display_name(g) as display_name,
  g.lang,
  g.token,
  g.max_attendees,
  g.scope,
  g.table_id,
  t.name as table_name,
  g.invite_sent_at,
  g.partner_invite_sent_at,
  g.first_opened_at,
  g.last_opened_at,
  g.open_count,
  g.deleted_at,
  g.created_at,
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
left join public.rsvps r on r.guest_id = g.id
left join public.tables t on t.id = g.table_id
left join public.wishes w on w.guest_id = g.id and w.source = 'rsvp';
revoke all on public.guest_list from anon;
grant select on public.guest_list to authenticated;
grant execute on function private.display_name(public.guests) to authenticated;


-- -----------------------------------------------------------------------------
-- Guest functions
-- -----------------------------------------------------------------------------
create function private.rsvp_json(p_guest uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'attending', r.attending,
    'attendees', r.attendees,
    'attend_traditional', coalesce(r.attend_traditional, false),
    'attend_yaounde', coalesce(r.attend_yaounde, false),
    'main_present', r.main_present,
    'partner_present', r.partner_present,
    'responded_at', r.responded_at,
    'message', w.message,
    'message_status', w.status
  )
  from public.rsvps r
  left join public.wishes w on w.guest_id = r.guest_id and w.source = 'rsvp'
  where r.guest_id = p_guest;
$$;

-- The guest's table, once they have accepted for the Yaoundé day.
create function private.table_json(p_guest uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'name', t.name,
    'mates', case when s.show_tablemates then coalesce((
      select jsonb_agg(private.display_name(o) order by o.name)
      from public.guests o
      left join public.rsvps orr on orr.guest_id = o.id
      where o.table_id = t.id
        and o.id <> g.id
        and o.deleted_at is null
        and coalesce(orr.attending, true)
    ), '[]'::jsonb) else '[]'::jsonb end
  )
  from public.guests g
  join public.rsvps r on r.guest_id = g.id and r.attending and coalesce(r.attend_yaounde, false)
  join public.tables t on t.id = g.table_id
  cross join public.settings s
  where g.id = p_guest and s.show_table;
$$;

create or replace function public.get_invitation(p_token text, p_preview boolean default false)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  g public.guests;
  s public.settings;
  tbl jsonb;
begin
  g := private.guest_for_token(p_token);
  if g.id is null then
    return null;
  end if;
  select * into s from public.settings;

  if not (p_preview and public.is_admin()) then
    update public.guests
       set open_count = open_count + 1,
           first_opened_at = coalesce(first_opened_at, now()),
           last_opened_at = now()
     where id = g.id;
  end if;

  tbl := private.table_json(g.id);

  return jsonb_build_object(
    'guest', jsonb_build_object(
      'name', private.display_name(g),
      'kind', g.kind,
      'first_name', g.name,
      'partner_name', g.partner_name,
      'lang', g.lang,
      'max_attendees', g.max_attendees,
      'scope', g.scope
    ),
    'rsvp', private.rsvp_json(g.id),
    'rsvp_open', private.replies_open(),
    'table', tbl,
    'settings', to_jsonb(s) - 'id' - 'wa_template_fr' - 'wa_template_en' - 'updated_at',
    'events', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', e.id, 'kind', e.kind, 'day_group', e.day_group,
               'title_fr', e.title_fr, 'title_en', e.title_en,
               'description_fr', e.description_fr, 'description_en', e.description_en,
               'dress_fr', e.dress_fr, 'dress_en', e.dress_en,
               'starts_at', e.starts_at, 'time_tbc', e.time_tbc,
               'venue', e.venue, 'city', e.city, 'maps_query', e.maps_query
             ) order by e.starts_at, e.sort)
      from public.events e
      where e.visible and (g.scope = 'all' or e.day_group = g.scope)
    ), '[]'::jsonb),
    'story', case when s.show_story then coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', c.id, 'title_fr', c.title_fr, 'title_en', c.title_en,
               'date_label_fr', c.date_label_fr, 'date_label_en', c.date_label_en,
               'body_fr', c.body_fr, 'body_en', c.body_en, 'photo_path', c.photo_path
             ) order by c.sort, c.created_at)
      from public.story_chapters c where c.visible
    ), '[]'::jsonb) else '[]'::jsonb end,
    'gallery', case when s.show_gallery then coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', p.id, 'path', p.path, 'width', p.width, 'height', p.height,
               'caption_fr', p.caption_fr, 'caption_en', p.caption_en
             ) order by p.sort, p.created_at)
      from public.gallery_photos p
    ), '[]'::jsonb) else '[]'::jsonb end,
    -- The introduction's photos: those marked for it, else the first ones.
    'intro_photos', case when s.show_intro then coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', p.id, 'path', p.path, 'width', p.width, 'height', p.height,
               'caption_fr', p.caption_fr, 'caption_en', p.caption_en
             ) order by p.featured desc, p.sort, p.created_at)
      from (
        select * from public.gallery_photos
        order by featured desc, sort, created_at
        limit 3
      ) p
    ), '[]'::jsonb) else '[]'::jsonb end,
    'wishes', case when s.show_wishes then coalesce((
      select jsonb_agg(private.wish_json(w, g.id) order by w.created_at desc)
      from (
        select w.* from public.wishes w
        join public.guests a on a.id = w.guest_id and a.deleted_at is null
        where w.status = 'approved'
        order by w.created_at desc
        limit 300
      ) w
    ), '[]'::jsonb) else '[]'::jsonb end,
    'rapa_orders', coalesce((
      select jsonb_agg(private.rapa_order_json(o) order by o.created_at desc)
      from public.rapa_orders o where o.guest_id = g.id
    ), '[]'::jsonb),
    'registry_count', case when s.show_gifts
      then (select count(*) from public.registry_gifts where available) else 0 end
  );
end;
$$;


-- One reply per invitation, with the occasions, who is coming, and an
-- optional wish. Editable until the deadline.
drop function public.submit_rsvp(text, boolean, int);
create function public.submit_rsvp(
  p_token text,
  p_attending boolean,
  p_attendees int default 1,
  p_traditional boolean default null,
  p_yaounde boolean default null,
  p_main_present boolean default null,
  p_partner_present boolean default null,
  p_message text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.guests;
  s public.settings;
  n int;
  trad boolean := false;
  yao boolean := false;
  main boolean;
  partner boolean;
  msg text := trim(coalesce(p_message, ''));
  existing public.wishes;
begin
  g := private.guest_for_token(p_token);
  if g.id is null then
    raise exception 'invalid_token';
  end if;
  if not private.replies_open() then
    raise exception 'rsvp_closed';
  end if;
  if p_attending is null then
    raise exception 'answer_required';
  end if;
  select * into s from public.settings;

  if length(msg) > 600 then
    raise exception 'message_length';
  end if;
  if msg <> '' and length(msg) < 2 then
    raise exception 'message_length';
  end if;
  if private.contains_link(msg) then
    raise exception 'links_not_allowed';
  end if;

  if p_attending then
    if g.scope = 'all' then
      trad := coalesce(p_traditional, false);
      yao := coalesce(p_yaounde, false);
    elsif g.scope = 'traditional' then
      trad := true;
    else
      yao := true;
    end if;
    if not (trad or yao) then
      raise exception 'occasion_required';
    end if;

    if g.kind = 'couple' then
      main := coalesce(p_main_present, true);
      partner := coalesce(p_partner_present, true);
      if not (main or partner) then
        raise exception 'attendees_invalid';
      end if;
      n := main::int + partner::int;
    else
      n := coalesce(p_attendees, 1);
      if n < 1 or n > g.max_attendees then
        raise exception 'attendees_invalid';
      end if;
    end if;
  else
    n := 0;
  end if;

  insert into public.rsvps as x
    (guest_id, attending, attendees, attend_traditional, attend_yaounde, main_present, partner_present)
  values (g.id, p_attending, n, trad, yao, main, partner)
  on conflict (guest_id) do update
    set attending = excluded.attending,
        attendees = excluded.attendees,
        attend_traditional = excluded.attend_traditional,
        attend_yaounde = excluded.attend_yaounde,
        main_present = excluded.main_present,
        partner_present = excluded.partner_present,
        responded_at = now();

  -- The wish that travels with the reply: one per invitation.
  select * into existing from public.wishes
   where guest_id = g.id and source = 'rsvp' for update;
  if msg = '' then
    if existing.id is not null then
      delete from public.wishes where id = existing.id;
    end if;
  elsif existing.id is null then
    insert into public.wishes (guest_id, author_name, message, status, source)
    values (g.id, left(private.display_name(g), 80), msg,
            case when s.wishes_auto_publish then 'approved' else 'pending' end, 'rsvp');
  elsif existing.message <> msg then
    update public.wishes
       set message = msg,
           author_name = left(private.display_name(g), 80),
           status = case when s.wishes_auto_publish then 'approved' else 'pending' end,
           created_at = now()
     where id = existing.id;
  end if;

  -- The reply, plus the table the guest may just have been given.
  return private.rsvp_json(g.id) || jsonb_build_object('table', private.table_json(g.id));
end;
$$;


-- A guest lets the couple know they sent a gift by Mobile Money.
create function public.announce_donation(
  p_token text,
  p_method text,
  p_amount int default null,
  p_message text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.guests;
  s public.settings;
  pay text;
  msg text := trim(coalesce(p_message, ''));
  d public.gift_donations;
begin
  g := private.guest_for_token(p_token);
  if g.id is null then
    raise exception 'invalid_token';
  end if;
  select * into s from public.settings;
  if not (s.show_gifts and s.show_donation) then
    raise exception 'donations_closed';
  end if;
  pay := case
    when p_method = s.pay_provider_1 and s.pay_number_1 is not null then s.pay_number_1
    when p_method = s.pay_provider_2 and s.pay_number_2 is not null then s.pay_number_2
  end;
  if pay is null then
    raise exception 'method_invalid';
  end if;
  if p_amount is not null and (p_amount < 1 or p_amount > 100000000) then
    raise exception 'amount_invalid';
  end if;
  if length(msg) > 300 then
    raise exception 'message_length';
  end if;
  if private.contains_link(msg) then
    raise exception 'links_not_allowed';
  end if;
  if (select count(*) from public.gift_donations
      where guest_id = g.id and created_at > now() - interval '1 day') >= 5 then
    raise exception 'rate_limited';
  end if;

  insert into public.gift_donations (guest_id, author_name, method, payment_number, amount, message)
  values (g.id, private.display_name(g), p_method, pay, p_amount, msg)
  returning * into d;

  return jsonb_build_object('id', d.id, 'created_at', d.created_at);
end;
$$;


-- The guest book form and the language write-back are no longer used by the
-- site: wishes come with the reply, and the couple sets the language.
revoke execute on function
  public.post_wish(text, text, text),
  public.delete_own_wish(text, uuid),
  public.set_language(text, text)
from anon, authenticated;

revoke execute on function
  public.submit_rsvp(text, boolean, int, boolean, boolean, boolean, boolean, text),
  public.announce_donation(text, text, int, text)
from public;
grant execute on function
  public.submit_rsvp(text, boolean, int, boolean, boolean, boolean, boolean, text),
  public.announce_donation(text, text, int, text)
to anon, authenticated;


-- -----------------------------------------------------------------------------
-- Studio functions
-- -----------------------------------------------------------------------------
drop function public.mark_invite_sent(uuid);
create function public.mark_invite_sent(p_guest_id uuid, p_partner boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  if p_partner then
    update public.guests
       set partner_invite_sent_at = coalesce(partner_invite_sent_at, now()),
           invite_sent_at = coalesce(invite_sent_at, now())
     where id = p_guest_id and kind = 'couple';
  else
    update public.guests set invite_sent_at = coalesce(invite_sent_at, now()) where id = p_guest_id;
  end if;
end;
$$;

-- Spreadsheet import. Rows: {name, phone?, partner_name?, partner_phone?,
-- max_attendees?, lang?}. A row with a partner name is a couple. A row
-- matches an active invitation by either phone, or by name without phones.
create or replace function public.import_guests(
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
    trim(regexp_replace(r ->> 'name', '\s+', ' ', 'g')) as name,
    nullif(regexp_replace(coalesce(r ->> 'phone', ''), '\D', '', 'g'), '') as phone,
    nullif(trim(regexp_replace(coalesce(r ->> 'partner_name', ''), '\s+', ' ', 'g')), '') as partner_name,
    nullif(regexp_replace(coalesce(r ->> 'partner_phone', ''), '\D', '', 'g'), '') as partner_phone,
    r ? 'max_attendees' and nullif(r ->> 'max_attendees', '') is not null as max_given,
    case when nullif(r ->> 'max_attendees', '') is not null then (r ->> 'max_attendees')::int end as max_attendees,
    nullif(lower(trim(coalesce(r ->> 'lang', ''))), '') as lang,
    null::uuid as guest_id
  from jsonb_array_elements(p_rows) with ordinality as x(r, ord);

  if exists (select 1 from pg_temp.import_rows where name is null or length(name) not between 1 and 120) then
    raise exception 'invalid_name';
  end if;
  if exists (select 1 from pg_temp.import_rows where partner_name is not null and length(partner_name) > 120) then
    raise exception 'invalid_name';
  end if;
  if exists (select 1 from pg_temp.import_rows
             where (phone is not null and phone !~ '^[0-9]{8,15}$')
                or (partner_phone is not null and partner_phone !~ '^[0-9]{8,15}$')) then
    raise exception 'invalid_phone';
  end if;
  if exists (select 1 from pg_temp.import_rows
             where max_given and partner_name is null and (max_attendees is null or max_attendees not between 1 and 20)) then
    raise exception 'invalid_max_attendees';
  end if;
  if exists (select 1 from pg_temp.import_rows where lang is not null and lang not in ('fr', 'en')) then
    raise exception 'invalid_lang';
  end if;

  update pg_temp.import_rows i
     set guest_id = (
       select g.id from public.guests g
       where g.deleted_at is null
         and ((i.phone is not null and i.phone in (g.phone, g.partner_phone))
              or (i.partner_phone is not null and i.partner_phone in (g.phone, g.partner_phone))
              or (i.phone is null and i.partner_phone is null and lower(g.name) = lower(i.name)))
       order by g.created_at
       limit 1
     )
   where true;

  create temp table pg_temp.import_diff on commit drop as
  select i.*, g.id as gid, g.name as old_name, g.phone as old_phone,
         g.partner_name as old_partner_name, g.partner_phone as old_partner_phone,
         g.max_attendees as old_max, g.lang as old_lang, g.kind as old_kind,
         (g.name <> i.name
          or g.phone is distinct from coalesce(i.phone, g.phone)
          or g.partner_name is distinct from i.partner_name
          or (i.partner_name is not null and g.partner_phone is distinct from coalesce(i.partner_phone, g.partner_phone))
          or (i.partner_name is null and i.max_given and g.max_attendees <> i.max_attendees)
          or (i.lang is not null and g.lang <> i.lang)) as differs
  from pg_temp.import_rows i
  join public.guests g on g.id = i.guest_id;

  select jsonb_build_object(
    'added', coalesce((
      select jsonb_agg(jsonb_build_object(
               'name', case when i.partner_name is null then i.name else i.name || ' & ' || i.partner_name end,
               'phone', i.phone,
               'max_attendees', case when i.partner_name is null then coalesce(i.max_attendees, 1) else 2 end)
             order by i.row_number)
      from pg_temp.import_rows i where i.guest_id is null
    ), '[]'::jsonb),
    'changed', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', d.gid,
               'name', case when d.partner_name is null then d.name else d.name || ' & ' || d.partner_name end,
               'old_name', case when d.old_partner_name is null then d.old_name else d.old_name || ' & ' || d.old_partner_name end,
               'phone', coalesce(d.phone, d.old_phone), 'old_phone', d.old_phone,
               'max_attendees', case when d.partner_name is not null then 2 else coalesce(d.max_attendees, d.old_max) end,
               'old_max_attendees', d.old_max) order by d.row_number)
      from pg_temp.import_diff d where d.differs
    ), '[]'::jsonb),
    'missing', coalesce((
      select jsonb_agg(jsonb_build_object('id', g.id, 'name', private.display_name(g), 'phone', g.phone) order by g.name)
      from public.guests g
      where g.deleted_at is null
        and not exists (select 1 from pg_temp.import_rows i where i.guest_id = g.id)
    ), '[]'::jsonb),
    'unchanged', (select count(*) from pg_temp.import_diff d where not d.differs)
  ) into summary;

  if p_apply then
    if p_remove_missing then
      update public.guests g set deleted_at = now()
       where g.deleted_at is null
         and not exists (select 1 from pg_temp.import_rows i where i.guest_id = g.id);
    end if;

    insert into public.guests (kind, name, phone, partner_name, partner_phone, max_attendees, lang)
    select case when i.partner_name is null then 'individual' else 'couple' end,
           i.name, i.phone, i.partner_name, i.partner_phone,
           coalesce(i.max_attendees, 1), coalesce(i.lang, 'fr')
      from pg_temp.import_rows i where i.guest_id is null
     order by i.row_number;

    update public.guests g
       set kind = case when i.partner_name is null then 'individual' else 'couple' end,
           name = i.name,
           phone = coalesce(i.phone, g.phone),
           partner_name = i.partner_name,
           partner_phone = case when i.partner_name is null then null
                                else coalesce(i.partner_phone, g.partner_phone) end,
           max_attendees = case when i.max_given then i.max_attendees else g.max_attendees end,
           lang = coalesce(i.lang, g.lang)
      from pg_temp.import_rows i
     where g.id = i.guest_id;
  end if;

  return summary;
end;
$$;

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
      select g.*, r.attending, r.attendees, r.attend_traditional, r.attend_yaounde
      from public.guests g
      left join public.rsvps r on r.guest_id = g.id
      where g.deleted_at is null
    )
    select jsonb_build_object(
      'invitations', (select count(*) from g),
      'couples', (select count(*) from g where kind = 'couple'),
      'invited_people', (select coalesce(sum(max_attendees), 0) from g),
      'sent', (select count(*) from g where invite_sent_at is not null),
      'opened', (select count(*) from g where first_opened_at is not null),
      'accepted', (select count(*) from g where attending),
      'declined', (select count(*) from g where attending = false),
      'pending', (select count(*) from g where attending is null),
      'confirmed_people', (select coalesce(sum(attendees), 0) from g where attending),
      'people_traditional', (select coalesce(sum(attendees), 0) from g where attending and attend_traditional),
      'people_yaounde', (select coalesce(sum(attendees), 0) from g where attending and attend_yaounde),
      'seated_invitations', (select count(*) from g where table_id is not null),
      'tables', (select count(*) from public.tables),
      'tables_used', (select count(distinct table_id) from g where table_id is not null),
      'gifts', (select count(*) from public.registry_gifts),
      'gifts_reserved', (select count(distinct r.gift_id) from public.gift_reservations r
                         join g on g.id = r.guest_id),
      'gift_reservations', (select count(*) from public.gift_reservations r
                            join g on g.id = r.guest_id),
      'donations', (select count(*) from public.gift_donations),
      'donations_unreceived', (select count(*) from public.gift_donations where not received),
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

revoke execute on function public.mark_invite_sent(uuid, boolean) from public, anon;
grant execute on function public.mark_invite_sent(uuid, boolean) to authenticated;

-- New private helpers stay closed to everyone but the functions above.
revoke execute on function
  private.guests_normalize(),
  private.seat_guest(uuid),
  private.rsvp_json(uuid),
  private.table_json(uuid)
from public, anon, authenticated;
