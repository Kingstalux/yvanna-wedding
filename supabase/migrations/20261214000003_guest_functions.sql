-- =============================================================================
-- Migration 3: what guests can do, through their private link
--
-- Guests never sign in. Every action goes through one of these functions,
-- which first looks the secret token up; an unknown or removed token gets
-- nothing. `security definer` lets them read and write the closed tables,
-- but each one only touches the rows of the guest whose token was given,
-- and validates its inputs itself.
--
-- Errors are short codes ('rsvp_closed', 'gift_taken'…) that the website
-- translates into French/English messages (src/guest/api.ts).
-- =============================================================================

create function private.guest_for_token(p_token text)
returns public.guests
language sql
stable
security definer
set search_path = ''
as $$
  select g.* from public.guests g
  where g.token = p_token and g.deleted_at is null;
$$;

-- Replies are open unless the couple closed them or the deadline has passed
-- (the deadline day itself is included, in Cameroon time).
create function private.replies_open()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not s.close_replies
     and (s.rsvp_deadline is null
          or now() < ((s.rsvp_deadline + 1)::timestamp at time zone 'Africa/Douala'))
  from public.settings s;
$$;

create function private.wish_json(w public.wishes, p_guest uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', w.id,
    'author', w.author_name,
    'message', w.message,
    'created_at', w.created_at,
    'mine', w.guest_id = p_guest,
    'status', case when w.guest_id = p_guest then w.status else 'approved' end
  );
$$;

create function private.rapa_order_json(o public.rapa_orders)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', o.id,
    'created_at', o.created_at,
    'customer_name', o.customer_name,
    'quantity', o.quantity,
    'options', o.options,
    'unit_price', o.unit_price,
    'total', o.total,
    'payment_number', o.payment_number,
    'status', o.status,
    'has_proof', o.proof_path is not null,
    -- Lets the guest retry a failed proof upload for a little while.
    'proof_key', case
      when o.proof_path is null and o.status = 'pending'
       and o.created_at > now() - interval '2 hours' then o.proof_key
    end
  );
$$;


-- -----------------------------------------------------------------------------
-- get_invitation: everything a guest's page needs, in one call. Records the
-- visit unless the couple is previewing. Null for an unknown token.
-- -----------------------------------------------------------------------------
create function public.get_invitation(p_token text, p_preview boolean default false)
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

  if s.show_table and g.table_id is not null then
    select jsonb_build_object(
      'name', t.name,
      'mates', case when s.show_tablemates then coalesce((
        select jsonb_agg(o.name order by o.name)
        from public.guests o
        left join public.rsvps r on r.guest_id = o.id
        where o.table_id = t.id
          and o.id <> g.id
          and o.deleted_at is null
          and coalesce(r.attending, true)
      ), '[]'::jsonb) else '[]'::jsonb end
    ) into tbl
    from public.tables t where t.id = g.table_id;
  end if;

  return jsonb_build_object(
    'guest', jsonb_build_object(
      'name', g.name,
      'lang', g.lang,
      'max_attendees', g.max_attendees,
      'scope', g.scope
    ),
    'rsvp', (
      select jsonb_build_object('attending', r.attending, 'attendees', r.attendees,
                                'responded_at', r.responded_at)
      from public.rsvps r where r.guest_id = g.id
    ),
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
    'wishes', case when s.show_wishes then coalesce((
      select jsonb_agg(private.wish_json(w, g.id) order by w.created_at desc)
      from (
        select w.* from public.wishes w
        join public.guests a on a.id = w.guest_id and a.deleted_at is null
        where w.status = 'approved' or (w.guest_id = g.id and w.status = 'pending')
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


create function public.set_language(p_token text, p_lang text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.guests;
begin
  if p_lang not in ('fr', 'en') then
    raise exception 'invalid_lang';
  end if;
  g := private.guest_for_token(p_token);
  if g.id is null then
    raise exception 'invalid_token';
  end if;
  update public.guests set lang = p_lang where id = g.id;
end;
$$;


-- -----------------------------------------------------------------------------
-- submit_rsvp: one reply per invitation (upsert), editable until the deadline.
-- -----------------------------------------------------------------------------
create function public.submit_rsvp(p_token text, p_attending boolean, p_attendees int default 1)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.guests;
  n int;
  r public.rsvps;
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

  if p_attending then
    n := coalesce(p_attendees, 1);
    if n < 1 or n > g.max_attendees then
      raise exception 'attendees_invalid';
    end if;
  else
    n := 0;
  end if;

  insert into public.rsvps as x (guest_id, attending, attendees)
  values (g.id, p_attending, n)
  on conflict (guest_id) do update
    set attending = excluded.attending,
        attendees = excluded.attendees,
        responded_at = now()
  returning * into r;

  return jsonb_build_object(
    'attending', r.attending,
    'attendees', r.attendees,
    'responded_at', r.responded_at
  );
end;
$$;


-- -----------------------------------------------------------------------------
-- Guest book
-- -----------------------------------------------------------------------------
create function public.post_wish(p_token text, p_author text, p_message text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.guests;
  s public.settings;
  author text := trim(coalesce(p_author, ''));
  msg text := trim(coalesce(p_message, ''));
  w public.wishes;
begin
  g := private.guest_for_token(p_token);
  if g.id is null then
    raise exception 'invalid_token';
  end if;
  select * into s from public.settings;
  if not s.show_wishes then
    raise exception 'wishes_closed';
  end if;
  if author = '' then
    author := g.name;
  end if;
  if length(author) > 80 then
    raise exception 'name_length';
  end if;
  if length(msg) < 2 or length(msg) > 600 then
    raise exception 'message_length';
  end if;
  if private.contains_link(msg) or private.contains_link(author) then
    raise exception 'links_not_allowed';
  end if;
  if (select count(*) from public.wishes
      where guest_id = g.id and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'rate_limited';
  end if;

  insert into public.wishes (guest_id, author_name, message, status)
  values (g.id, author, msg, case when s.wishes_auto_publish then 'approved' else 'pending' end)
  returning * into w;

  return private.wish_json(w, g.id);
end;
$$;

create function public.delete_own_wish(p_token text, p_wish_id uuid)
returns boolean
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
  delete from public.wishes where id = p_wish_id and guest_id = g.id;
  return found;
end;
$$;


-- -----------------------------------------------------------------------------
-- Gift registry. reserve_gift locks the gift row, so two guests reserving
-- the same exclusive gift at the same instant are served one after the
-- other: the second one is told 'gift_taken'.
-- -----------------------------------------------------------------------------
create function public.get_registry(p_token text)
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
             'quantity', x.quantity,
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

create function public.reserve_gift(p_token text, p_gift_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.guests;
  gift public.registry_gifts;
  taken int;
begin
  g := private.guest_for_token(p_token);
  if g.id is null then
    raise exception 'invalid_token';
  end if;
  if not (select show_gifts from public.settings) then
    raise exception 'gift_not_found';
  end if;

  -- Serialise everyone reserving this gift.
  select * into gift from public.registry_gifts where id = p_gift_id for update;
  if gift.id is null or not gift.available then
    raise exception 'gift_not_found';
  end if;

  if exists (select 1 from public.gift_reservations where gift_id = gift.id and guest_id = g.id) then
    return;  -- already theirs (a double tap)
  end if;

  select count(*) into taken
  from public.gift_reservations r
  join public.guests rg on rg.id = r.guest_id and rg.deleted_at is null
  where r.gift_id = gift.id;
  if taken >= gift.quantity then
    raise exception 'gift_taken';
  end if;

  if (select count(*) from public.gift_reservations where guest_id = g.id) >= 5 then
    raise exception 'too_many_gifts';
  end if;

  insert into public.gift_reservations (gift_id, guest_id) values (gift.id, g.id)
  on conflict do nothing;
end;
$$;

create function public.cancel_gift_reservation(p_token text, p_gift_id uuid)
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
  delete from public.gift_reservations where gift_id = p_gift_id and guest_id = g.id;
end;
$$;


-- -----------------------------------------------------------------------------
-- Rapa orders. The price, the total and the status are decided here, never
-- by the browser. Every order starts 'pending' until the couple has checked
-- the Mobile Money transfer.
-- -----------------------------------------------------------------------------
create function public.create_rapa_order(
  p_token text,
  p_name text,
  p_phone text,
  p_quantity int,
  p_options jsonb default '{}'::jsonb,
  p_payment_number text default null,
  p_transaction_ref text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.guests;
  s public.settings;
  name text := trim(coalesce(p_name, ''));
  phone text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  pay text := regexp_replace(coalesce(p_payment_number, ''), '\D', '', 'g');
  ref text := trim(coalesce(p_transaction_ref, ''));
  opts jsonb := coalesce(p_options, '{}'::jsonb);
  grp jsonb;
  groups int := 0;
  o public.rapa_orders;
begin
  g := private.guest_for_token(p_token);
  if g.id is null then
    raise exception 'invalid_token';
  end if;
  select * into s from public.settings;
  if not (s.rapa_enabled and s.show_rapa) then
    raise exception 'rapa_closed';
  end if;

  if length(name) < 2 or length(name) > 120 or private.contains_link(name) then
    raise exception 'name_invalid';
  end if;
  if phone !~ '^[0-9]{8,15}$' then
    raise exception 'phone_invalid';
  end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > s.rapa_max_qty then
    raise exception 'quantity_invalid';
  end if;
  if pay = '' or pay not in (coalesce(s.pay_number_1, ''), coalesce(s.pay_number_2, '')) then
    raise exception 'payment_number_invalid';
  end if;
  if length(ref) > 80 or private.contains_link(ref) then
    raise exception 'reference_invalid';
  end if;

  -- Options: every configured group needs one of its choices; nothing else.
  if jsonb_typeof(opts) <> 'object' then
    raise exception 'option_invalid';
  end if;
  for grp in select value from jsonb_array_elements(s.rapa_options) loop
    if jsonb_array_length(coalesce(grp -> 'choices', '[]'::jsonb)) = 0 then
      continue;
    end if;
    groups := groups + 1;
    if not ((grp -> 'choices') ? (opts ->> (grp ->> 'id'))) then
      raise exception 'option_invalid';
    end if;
  end loop;
  if (select count(*) from jsonb_object_keys(opts)) <> groups then
    raise exception 'option_invalid';
  end if;

  if (select count(*) from public.rapa_orders
      where guest_id = g.id and created_at > now() - interval '1 day') >= 10 then
    raise exception 'rate_limited';
  end if;

  insert into public.rapa_orders
    (guest_id, customer_name, phone, quantity, options, unit_price, total,
     payment_number, transaction_ref)
  values
    (g.id, name, phone, p_quantity, opts, s.rapa_price, s.rapa_price * p_quantity, pay, ref)
  returning * into o;

  return private.rapa_order_json(o);
end;
$$;

-- After uploading a proof to rapa-proofs/<proof_key>/proof.<ext>, the guest
-- records it on their order. Once only, and only for their own order.
create function public.attach_rapa_proof(p_token text, p_order_id uuid, p_path text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.guests;
  o public.rapa_orders;
begin
  g := private.guest_for_token(p_token);
  if g.id is null then
    raise exception 'invalid_token';
  end if;
  select * into o from public.rapa_orders
   where id = p_order_id and guest_id = g.id for update;
  if o.id is null then
    raise exception 'order_not_found';
  end if;
  if o.proof_path is not null or o.status <> 'pending' then
    raise exception 'proof_locked';
  end if;
  if p_path !~ ('^' || o.proof_key::text || '/proof\.(jpg|jpeg|png|webp|pdf)$') then
    raise exception 'proof_invalid';
  end if;
  if not exists (select 1 from storage.objects
                 where bucket_id = 'rapa-proofs' and name = p_path) then
    raise exception 'proof_invalid';
  end if;
  update public.rapa_orders set proof_path = p_path where id = o.id;
end;
$$;


-- Who may call what: guests (anon) only these functions.
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.new_token() to authenticated;
grant execute on function private.random_string(int, text) to authenticated;
grant execute on function private.seats_of(public.guests) to authenticated;

revoke execute on function
  public.get_invitation(text, boolean),
  public.set_language(text, text),
  public.submit_rsvp(text, boolean, int),
  public.post_wish(text, text, text),
  public.delete_own_wish(text, uuid),
  public.get_registry(text),
  public.reserve_gift(text, uuid),
  public.cancel_gift_reservation(text, uuid),
  public.create_rapa_order(text, text, text, int, jsonb, text, text),
  public.attach_rapa_proof(text, uuid, text)
from public;

grant execute on function
  public.get_invitation(text, boolean),
  public.set_language(text, text),
  public.submit_rsvp(text, boolean, int),
  public.post_wish(text, text, text),
  public.delete_own_wish(text, uuid),
  public.get_registry(text),
  public.reserve_gift(text, uuid),
  public.cancel_gift_reservation(text, uuid),
  public.create_rapa_order(text, text, text, int, jsonb, text, text),
  public.attach_rapa_proof(text, uuid, text)
to anon, authenticated;
