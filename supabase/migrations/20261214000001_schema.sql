-- =============================================================================
-- Migration 1: tables, helpers and integrity triggers
--
-- Maxwell & Yvanna's invitation site. Architecture adapted from the
-- Portfolio/wedding project (token-based guest functions, admins table),
-- consolidated into one clean schema.
--
-- RLS is switched ON for every table here; the policies come in migration 2.
-- Until then nobody using the public key can read or write anything.
--
-- Never edit a migration that has been pushed to production: add a new one.
-- =============================================================================

create schema if not exists private;

-- -----------------------------------------------------------------------------
-- Random tokens
-- -----------------------------------------------------------------------------
create function private.random_string(len int, alphabet text)
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  bytes bytea := extensions.gen_random_bytes(len);
  result text := '';
begin
  for i in 0 .. len - 1 loop
    result := result || substr(alphabet, (get_byte(bytes, i) % length(alphabet)) + 1, 1);
  end loop;
  return result;
end;
$$;

-- 16 characters from 62 letters/digits ≈ 95 bits: impossible to guess.
create function private.new_token()
returns text
language sql
volatile
set search_path = ''
as $$
  select private.random_string(16, 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789');
$$;

create function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Same "no web addresses" rule as the website (src/lib/validation.ts).
create function private.contains_link(p_text text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(p_text, '') ~* '(https?://|www\.)|\m[a-z0-9-]+\.(com|net|org|cm|fr|io|me|ly|app|co)\M';
$$;


-- -----------------------------------------------------------------------------
-- settings: one row with everything the couple edits in the studio.
-- Texts come in French (_fr, the default) and English (_en, optional: the
-- site falls back to French when the English text is empty).
-- -----------------------------------------------------------------------------
create table public.settings (
  id boolean primary key default true check (id),

  -- The couple and the dates
  first_name   text not null default 'Maxwell' check (length(trim(first_name)) between 1 and 60),
  second_name  text not null default 'Yvanna' check (length(trim(second_name)) between 1 and 60),
  countdown_at timestamptz not null default '2027-02-13 12:00:00+01',
  rsvp_deadline date,
  close_replies boolean not null default false,

  -- Photos (paths in the "media" bucket)
  hero_path           text,
  intro_photo_1_path  text,
  intro_photo_2_path  text,

  -- Texts
  intro_fr  text not null default '' check (length(intro_fr) <= 2000),
  intro_en  text not null default '' check (length(intro_en) <= 2000),
  letter_fr text not null default '' check (length(letter_fr) <= 5000),
  letter_en text not null default '' check (length(letter_en) <= 5000),
  dress_fr  text not null default '' check (length(dress_fr) <= 2000),
  dress_en  text not null default '' check (length(dress_en) <= 2000),

  -- Music (a licensed file uploaded by the couple)
  music_path    text,
  music_title   text not null default 'Moses Bliss – For Life' check (length(music_title) <= 120),
  music_enabled boolean not null default true,

  -- Mobile Money details. Providers stay empty until the couple confirms them.
  pay_holder     text not null default 'TIKOU DJUIFFO YVANNA' check (length(pay_holder) <= 120),
  pay_number_1   text check (pay_number_1 ~ '^[0-9]{8,15}$'),
  pay_provider_1 text check (length(pay_provider_1) <= 40),
  pay_number_2   text check (pay_number_2 ~ '^[0-9]{8,15}$'),
  pay_provider_2 text check (length(pay_provider_2) <= 40),

  -- The traditional fabric (Rapa)
  rapa_enabled        boolean not null default true,
  rapa_price          int not null default 4000 check (rapa_price between 1 and 10000000),
  rapa_max_qty        int not null default 20 check (rapa_max_qty between 1 and 100),
  rapa_name_fr        text not null default 'Le Rapa du mariage' check (length(rapa_name_fr) between 1 and 120),
  rapa_name_en        text not null default '' check (length(rapa_name_en) <= 120),
  rapa_description_fr text not null default '' check (length(rapa_description_fr) <= 2000),
  rapa_description_en text not null default '' check (length(rapa_description_en) <= 2000),
  rapa_image_path     text,
  -- Option groups the couple confirms, e.g.
  -- [{"id":"taille","label_fr":"Taille","label_en":"Size","choices":["3 yards","6 yards"]}]
  rapa_options        jsonb not null default '[]'::jsonb check (jsonb_typeof(rapa_options) = 'array'),

  -- Which sections guests see
  show_intro       boolean not null default true,
  show_story       boolean not null default true,
  show_programme   boolean not null default true,
  show_rapa        boolean not null default true,
  show_gallery     boolean not null default true,
  show_letter      boolean not null default true,
  show_gifts       boolean not null default true,
  show_dress       boolean not null default true,
  show_table       boolean not null default true,
  show_tablemates  boolean not null default true,
  show_rsvp        boolean not null default true,
  show_wishes      boolean not null default true,
  wishes_auto_publish boolean not null default false,

  -- Contact shown in the footer
  contact_name  text not null default '' check (length(contact_name) <= 120),
  contact_phone text check (contact_phone ~ '^[0-9]{8,15}$'),

  -- Optional colour overrides: {"purple":"#4B2377","gold":"#C9A227","ivory":"#FFFDF8"}
  theme jsonb not null default '{}'::jsonb check (jsonb_typeof(theme) = 'object'),

  -- WhatsApp invitation messages ({name}, {link}, {first}, {second})
  wa_template_fr text not null default '' check (length(wa_template_fr) <= 1500),
  wa_template_en text not null default '' check (length(wa_template_en) <= 1500),

  updated_at timestamptz not null default now()
);
alter table public.settings enable row level security;
create trigger settings_touch before update on public.settings
  for each row execute function private.touch_updated_at();


-- -----------------------------------------------------------------------------
-- events: the programme. maps_query is the text searched on Google Maps
-- (venue + town), so we never invent street addresses or coordinates.
-- -----------------------------------------------------------------------------
create table public.events (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'other'
    check (kind in ('traditional', 'civil', 'church', 'reception', 'party', 'other')),
  day_group text not null default 'yaounde' check (day_group in ('traditional', 'yaounde')),
  title_fr text not null check (length(trim(title_fr)) between 1 and 120),
  title_en text not null default '' check (length(title_en) <= 120),
  description_fr text not null default '' check (length(description_fr) <= 1000),
  description_en text not null default '' check (length(description_en) <= 1000),
  dress_fr text not null default '' check (length(dress_fr) <= 1000),
  dress_en text not null default '' check (length(dress_en) <= 1000),
  starts_at timestamptz not null,
  time_tbc boolean not null default false,
  venue text not null default '' check (length(venue) <= 160),
  city  text not null default '' check (length(city) <= 120),
  maps_query text not null default '' check (length(maps_query) <= 300),
  sort int not null default 0,
  visible boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.events enable row level security;


-- -----------------------------------------------------------------------------
-- tables: named tables (gemstones by default), each with a capacity.
-- -----------------------------------------------------------------------------
create table public.tables (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 60),
  capacity int not null default 10 check (capacity between 1 and 60),
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create unique index tables_name_key on public.tables (lower(trim(name)));
alter table public.tables enable row level security;


-- -----------------------------------------------------------------------------
-- guests: one row per invitation (a person, a couple or a family).
-- -----------------------------------------------------------------------------
create table public.guests (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 120),
  phone text check (phone ~ '^[0-9]{8,15}$'),
  lang text check (lang in ('fr', 'en')),
  token text not null unique default private.new_token(),
  -- How many people this invitation admits (the guest included).
  max_attendees int not null default 1 check (max_attendees between 1 and 20),
  -- Which part of the celebrations the invitation covers.
  scope text not null default 'all' check (scope in ('all', 'traditional', 'yaounde')),
  table_id uuid references public.tables (id) on delete set null,
  notes text not null default '' check (length(notes) <= 500),
  invite_sent_at  timestamptz,
  first_opened_at timestamptz,
  last_opened_at  timestamptz,
  open_count int not null default 0,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index guests_phone_idx on public.guests (phone);
create index guests_table_idx on public.guests (table_id);
create index guests_active_idx on public.guests (deleted_at) where deleted_at is null;
alter table public.guests enable row level security;
create trigger guests_touch before update on public.guests
  for each row execute function private.touch_updated_at();


-- -----------------------------------------------------------------------------
-- rsvps: one reply per invitation (the primary key makes duplicates impossible).
-- -----------------------------------------------------------------------------
create table public.rsvps (
  guest_id uuid primary key references public.guests (id) on delete cascade,
  attending boolean not null,
  attendees int not null check (
    (attending and attendees between 1 and 20) or (not attending and attendees = 0)
  ),
  responded_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.rsvps enable row level security;
create trigger rsvps_touch before update on public.rsvps
  for each row execute function private.touch_updated_at();


-- -----------------------------------------------------------------------------
-- story_chapters: "Notre histoire".
-- -----------------------------------------------------------------------------
create table public.story_chapters (
  id uuid primary key default gen_random_uuid(),
  title_fr text not null check (length(trim(title_fr)) between 1 and 120),
  title_en text not null default '' check (length(title_en) <= 120),
  date_label_fr text not null default '' check (length(date_label_fr) <= 60),
  date_label_en text not null default '' check (length(date_label_en) <= 60),
  body_fr text not null check (length(trim(body_fr)) between 1 and 4000),
  body_en text not null default '' check (length(body_en) <= 4000),
  photo_path text,
  sort int not null default 0,
  visible boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.story_chapters enable row level security;


-- -----------------------------------------------------------------------------
-- gallery_photos
-- -----------------------------------------------------------------------------
create table public.gallery_photos (
  id uuid primary key default gen_random_uuid(),
  path text not null unique,
  width int check (width > 0),
  height int check (height > 0),
  caption_fr text not null default '' check (length(caption_fr) <= 200),
  caption_en text not null default '' check (length(caption_en) <= 200),
  sort int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.gallery_photos enable row level security;


-- -----------------------------------------------------------------------------
-- Gift registry. A gift with quantity 1 is exclusive: one guest only.
-- -----------------------------------------------------------------------------
create table public.gift_categories (
  id uuid primary key default gen_random_uuid(),
  name_fr text not null check (length(trim(name_fr)) between 1 and 40),
  name_en text not null default '' check (length(name_en) <= 40),
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create unique index gift_categories_name_key on public.gift_categories (lower(trim(name_fr)));
alter table public.gift_categories enable row level security;

create table public.registry_gifts (
  id uuid primary key default gen_random_uuid(),
  title_fr text not null check (length(trim(title_fr)) between 1 and 120),
  title_en text not null default '' check (length(title_en) <= 120),
  description_fr text not null default '' check (length(description_fr) <= 400),
  description_en text not null default '' check (length(description_en) <= 400),
  photo_path text,
  category_id uuid references public.gift_categories (id) on delete set null,
  quantity int not null default 1 check (quantity between 1 and 50),
  available boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.registry_gifts enable row level security;

create table public.gift_reservations (
  gift_id uuid not null references public.registry_gifts (id) on delete cascade,
  guest_id uuid not null references public.guests (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (gift_id, guest_id)
);
create index gift_reservations_guest_idx on public.gift_reservations (guest_id);
alter table public.gift_reservations enable row level security;


-- -----------------------------------------------------------------------------
-- wishes: the guest book. Nothing is published until the couple approves it
-- (unless they switch on settings.wishes_auto_publish).
-- -----------------------------------------------------------------------------
create table public.wishes (
  id uuid primary key default gen_random_uuid(),
  guest_id uuid not null references public.guests (id) on delete cascade,
  author_name text not null check (length(trim(author_name)) between 1 and 80),
  message text not null check (length(trim(message)) between 1 and 600),
  status text not null default 'pending' check (status in ('pending', 'approved', 'hidden')),
  created_at timestamptz not null default now()
);
create index wishes_guest_idx on public.wishes (guest_id, created_at);
alter table public.wishes enable row level security;


-- -----------------------------------------------------------------------------
-- rapa_orders: purchase requests for the traditional fabric.
-- Prices are always computed by the database from settings, never sent by
-- the browser. Status starts 'pending' and only the couple can change it.
-- -----------------------------------------------------------------------------
create table public.rapa_orders (
  id uuid primary key default gen_random_uuid(),
  guest_id uuid references public.guests (id) on delete set null,
  customer_name text not null check (length(trim(customer_name)) between 2 and 120),
  phone text not null check (phone ~ '^[0-9]{8,15}$'),
  quantity int not null check (quantity between 1 and 100),
  options jsonb not null default '{}'::jsonb check (jsonb_typeof(options) = 'object'),
  unit_price int not null check (unit_price > 0),
  total int not null,
  payment_number text not null check (payment_number ~ '^[0-9]{8,15}$'),
  transaction_ref text not null default '' check (length(transaction_ref) <= 80),
  -- Random key that names the folder the guest may upload one proof into.
  proof_key uuid not null unique default gen_random_uuid(),
  proof_path text,
  status text not null default 'pending' check (status in ('pending', 'verified', 'rejected')),
  admin_note text not null default '' check (length(admin_note) <= 500),
  verified_at timestamptz,
  verified_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (total = unit_price * quantity)
);
create index rapa_orders_guest_idx on public.rapa_orders (guest_id, created_at);
create index rapa_orders_status_idx on public.rapa_orders (status);
alter table public.rapa_orders enable row level security;
create trigger rapa_orders_touch before update on public.rapa_orders
  for each row execute function private.touch_updated_at();

-- Record who verified or rejected a payment, and when.
create function private.stamp_rapa_review()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    if new.status = 'pending' then
      new.verified_at := null;
      new.verified_by := null;
    else
      new.verified_at := now();
      new.verified_by := (select auth.uid());
    end if;
  end if;
  return new;
end;
$$;
create trigger rapa_orders_review before update on public.rapa_orders
  for each row execute function private.stamp_rapa_review();


-- -----------------------------------------------------------------------------
-- admins: the accounts allowed into the studio. Added by hand (SQL editor).
-- -----------------------------------------------------------------------------
create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;


-- =============================================================================
-- Seating: capacity is enforced in the database.
--
-- A guest occupies:
--   • the number of people they confirmed, once they have accepted;
--   • their invitation's maximum while they haven't answered yet;
--   • nothing once they have declined (and they lose their table).
-- Since a reply can never exceed max_attendees, a guest's answer can only
-- keep or shrink their footprint: only the couple's own edits can overflow
-- a table, and those are refused with 'table_full'.
-- =============================================================================
create function private.seats_of(p_guest public.guests)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_guest.deleted_at is not null then 0
    when r.guest_id is null then p_guest.max_attendees
    when r.attending then r.attendees
    else 0
  end
  from (select 1) one
  left join public.rsvps r on r.guest_id = p_guest.id;
$$;

create function private.used_seats(p_table uuid)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(private.seats_of(g)), 0)::int
  from public.guests g
  where g.table_id = p_table and g.deleted_at is null;
$$;

create function private.lock_seating()
returns void
language sql
volatile
set search_path = ''
as $$
  select pg_advisory_xact_lock(hashtext('yvanna.seating'));
$$;

-- Before a guest changes: a removed guest gives up their table.
create function private.guests_before_seating()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.deleted_at is not null then
    new.table_id := null;
  end if;
  return new;
end;
$$;
create trigger guests_before_seating before insert or update on public.guests
  for each row execute function private.guests_before_seating();

-- After a guest is placed or their invitation grows: check the table.
create function private.guests_check_table()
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
  select capacity into cap from public.tables where id = new.table_id;
  if private.used_seats(new.table_id) > cap then
    raise exception 'table_full';
  end if;
  return null;
end;
$$;
create trigger guests_check_table
  after insert or update of table_id, max_attendees, deleted_at on public.guests
  for each row execute function private.guests_check_table();

-- A declined reply frees the seat.
create function private.rsvps_after_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not new.attending then
    perform private.lock_seating();
    update public.guests set table_id = null where id = new.guest_id and table_id is not null;
  end if;
  return null;
end;
$$;
create trigger rsvps_after_change after insert or update on public.rsvps
  for each row execute function private.rsvps_after_change();

-- A table can't shrink below the people already seated at it.
create function private.tables_check_capacity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.capacity < old.capacity then
    perform private.lock_seating();
    if private.used_seats(new.id) > new.capacity then
      raise exception 'capacity_below_occupancy';
    end if;
  end if;
  return null;
end;
$$;
create trigger tables_check_capacity after update of capacity on public.tables
  for each row execute function private.tables_check_capacity();


-- -----------------------------------------------------------------------------
-- guest_list: what the studio's guest pages read. security_invoker = the
-- caller's RLS applies, so it is just as closed as the tables themselves.
-- -----------------------------------------------------------------------------
create view public.guest_list
with (security_invoker = true)
as
select
  g.id,
  g.name,
  g.phone,
  g.lang,
  g.token,
  g.max_attendees,
  g.scope,
  g.table_id,
  t.name as table_name,
  g.notes,
  g.invite_sent_at,
  g.first_opened_at,
  g.last_opened_at,
  g.open_count,
  g.deleted_at,
  g.created_at,
  r.attending,
  r.attendees,
  r.responded_at,
  private.seats_of(g) as seats
from public.guests g
left join public.rsvps r on r.guest_id = g.id
left join public.tables t on t.id = g.table_id;

-- Helpers stay private. The studio inserts guests directly (token default),
-- and reads the guest_list view (seats_of), so `authenticated` may run those.
revoke all on schema private from public;
revoke execute on all functions in schema private from public, anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.new_token() to authenticated;
grant execute on function private.random_string(int, text) to authenticated;
grant execute on function private.seats_of(public.guests) to authenticated;
