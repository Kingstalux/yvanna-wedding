-- Database rules that the browser can't bypass. Run with `npm run test:db`
-- (local only: it relies on the seeded test invitations). Everything runs in
-- a transaction that is rolled back at the end.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(65);

-- Helpers to act as a guest (anon) or as the couple (seeded admin user).
create function pg_temp.as_anon() returns void language sql as $$
  select set_config('role', 'anon', true), set_config('request.jwt.claims', '{"role":"anon"}', true);
$$;
create function pg_temp.as_admin() returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claims',
           '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
$$;
create function pg_temp.as_owner() returns void language sql as $$
  select set_config('role', 'postgres', true);
$$;

-- ---------------------------------------------------------------- seating
select pg_temp.as_admin();
-- A table of 2 with one seat held back by the couple: one seat left.
insert into public.tables (name, capacity, held_seats, held_note) values ('Test-2', 2, 1, 'Officiant');

select throws_like(
  $$ select public.assign_table('aaaaaaaa-0000-0000-0000-000000000006',
       (select id from public.tables where name = 'Test-2')) $$,
  '%table_full%',
  'a couple (2 seats) does not fit where a held seat leaves only 1'
);

select throws_like(
  $$ select public.assign_table('aaaaaaaa-0000-0000-0000-000000000003',
       (select id from public.tables where name = 'Test-2')) $$,
  '%not_attending%',
  'a guest who declined cannot be seated'
);

select throws_like(
  $$ update public.tables set capacity = 2 where name = 'Améthyste' $$,
  '%capacity_below_occupancy%',
  'capacity cannot drop below the seats already taken'
);

select throws_like(
  $$ update public.tables set held_seats = capacity - 1 where name = 'Améthyste' $$,
  '%capacity_below_occupancy%',
  'nor can held seats push a table past its capacity'
);

-- ---------------------------------------------------------------- places: 1 or 2
insert into public.guests (kind, name, max_attendees) values ('individual', 'Test Solo', 5);
insert into public.guests (kind, name, partner_name, max_attendees) values ('couple', 'Test Un', 'Test Deux', 1);
select is((select max_attendees from public.guests where name = 'Test Solo'), 1,
  'an individual invitation is always for 1 person');
select is((select max_attendees from public.guests where name = 'Test Un'), 2,
  'a couple invitation is always for 2');

select lives_ok(
  $$ select public.assign_table('aaaaaaaa-0000-0000-0000-000000000005',
       (select id from public.tables where name = 'Test-2')) $$,
  'a confirmed guest for 1 takes the last free seat'
);

-- A decline frees the seat.
select pg_temp.as_anon();
select public.submit_rsvp('demo-ami', false, 0);
select pg_temp.as_owner();
select is(
  (select table_id from public.guests where token = 'demo-ami'),
  null,
  'declining removes the guest from their table'
);

-- ---------------------------------------------------------------- RSVP
select pg_temp.as_anon();
select throws_like(
  $$ select public.submit_rsvp('demo', true, 2, true, true) $$,
  '%attendees_invalid%',
  'an individual cannot reply for 2'
);
select lives_ok($$ select public.submit_rsvp('demo', true, 1, true, true) $$, 'replying within the limit works');
select lives_ok($$ select public.submit_rsvp('demo', true, 1, false, true) $$, 'a reply can be changed before the deadline');
select pg_temp.as_owner();
select is((select count(*)::int from public.rsvps r join public.guests g on g.id = r.guest_id where g.token = 'demo'),
  1, 'changing a reply never creates a duplicate');

update public.settings set rsvp_deadline = current_date - 2;
select pg_temp.as_anon();
select throws_like(
  $$ select public.submit_rsvp('demo', true, 1, true, true) $$,
  '%rsvp_closed%',
  'no reply after the deadline'
);
select pg_temp.as_owner();
update public.settings set rsvp_deadline = null;

-- ---------------------------------------------------------------- Rapa
select pg_temp.as_anon();
create temp table rapa as
  select public.create_rapa_order('demo', 'Famille Kamga', '677112233', 3, '{}', '656952779', '') as o;
grant select on rapa to anon, authenticated;
select is((select (o ->> 'total')::int from rapa), 12000, 'the total is computed by the server: 3 × 4 000');
select is((select o ->> 'status' from rapa), 'pending', 'a new order is always pending');

select throws_like(
  $$ select public.create_rapa_order('demo', 'Famille Kamga', '677112233', 1, '{}', '699999999', '') $$,
  '%payment_number_invalid%',
  'an order paid to an unknown number is refused'
);

select pg_temp.as_admin();
update public.rapa_orders set status = 'verified' where id = (select (o ->> 'id')::uuid from rapa);
select is(
  (select verified_by from public.rapa_orders where id = (select (o ->> 'id')::uuid from rapa)),
  '11111111-1111-1111-1111-111111111111'::uuid,
  'verifying an order records who did it'
);

-- ---------------------------------------------------------------- wishes (via the RSVP)
select pg_temp.as_anon();
select throws_like(
  $$ select public.post_wish('demo', 'Famille Kamga', 'Tous nos vœux !') $$,
  '%permission denied%',
  'the old guest-book form is closed: wishes come with the reply'
);
select lives_ok(
  $$ select public.submit_rsvp('demo', true, 1, true, true, null, null, 'Tous nos vœux de bonheur !') $$,
  'a reply can carry a wish'
);
select pg_temp.as_owner();
select is(
  (select status || '/' || source from public.wishes where guest_id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  'approved/rsvp',
  'the wish is published straight away and marked as coming from the reply'
);
update public.wishes set status = 'hidden' where guest_id = 'aaaaaaaa-0000-0000-0000-000000000001';
select pg_temp.as_anon();
select public.submit_rsvp('demo', false, 0, null, null, null, null, 'Désolés, de tout cœur avec vous.');
select pg_temp.as_owner();
select is(
  (select status from public.wishes where guest_id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  'pending',
  'a hidden wish that is rewritten comes back for approval, not straight to the site'
);
select is(
  (select count(*)::int from public.wishes where guest_id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  1,
  'changing the reply updates the same wish, never a second one'
);
select pg_temp.as_anon();
select throws_like(
  $$ select public.submit_rsvp('demo', false, 0, null, null, null, null, 'Voir https://example.com') $$,
  '%links_not_allowed%',
  'a wish with a link is refused'
);
select pg_temp.as_anon();
select public.submit_rsvp('demo', false, 0, null, null, null, null, '');
select pg_temp.as_owner();
select is(
  (select count(*)::int from public.wishes where guest_id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  0,
  'emptying the message removes the wish'
);

-- ---------------------------------------------------------------- occasions & automatic seating
select pg_temp.as_anon();
select throws_like(
  $$ select public.submit_rsvp('demo', true, 1, false, false) $$,
  '%occasion_required%',
  'accepting needs at least one ceremony'
);
select public.submit_rsvp('demo', true, 1, true, false);
select pg_temp.as_owner();
select is(
  (select table_id from public.guests where token = 'demo'),
  null,
  'a guest coming only to the traditional wedding gets no table'
);
select pg_temp.as_admin();
select throws_like(
  $$ select public.assign_table('aaaaaaaa-0000-0000-0000-000000000001',
       (select id from public.tables where name = 'Saphir')) $$,
  '%not_attending_yaounde%',
  'nor can the couple seat them by hand'
);
-- Held seats are never filled automatically: hold every free seat, then accept.
select pg_temp.as_owner();
create temp table held_before as select id, held_seats from public.tables;
update public.tables set held_seats = capacity - (private.used_seats(id) - held_seats);
select pg_temp.as_anon();
select public.submit_rsvp('demo', true, 1, true, true);
select pg_temp.as_owner();
select is(
  (select table_id from public.guests where token = 'demo'),
  null,
  'held seats are never given away automatically: the guest waits to be placed'
);
update public.tables t set held_seats = b.held_seats from held_before b where b.id = t.id;
select pg_temp.as_anon();
select public.submit_rsvp('demo', false, 0);
select public.submit_rsvp('demo', true, 1, true, true);
select pg_temp.as_owner();
select isnt(
  (select table_id from public.guests where token = 'demo'),
  null,
  'accepting for Yaoundé seats the guest automatically'
);
select is(
  (select t.name from public.guests g join public.tables t on t.id = g.table_id where g.token = 'demo'),
  'Améthyste',
  'at the fullest table that still has room'
);
select pg_temp.as_anon();
select is(
  public.get_invitation('demo') -> 'table' ->> 'name',
  'Améthyste',
  'the guest sees their table'
);
select is(
  public.get_invitation('demo') -> 'table',
  jsonb_build_object('name', 'Améthyste'),
  'the guest sees only their table''s name, never their tablemates'
);
select ok(
  not (public.get_invitation('demo') -> 'settings' ? 'show_tablemates'),
  'there is no tablemates setting any more'
);
select is(
  public.get_invitation('demo-trad') -> 'table',
  'null'::jsonb,
  'a guest without a Yaoundé acceptance sees no table'
);
select ok(
  not (public.get_invitation('demo') -> 'settings' ? 'contact_phone'),
  'the invitation exposes no contact number'
);
select ok(
  public.get_invitation('demo')::text not like '%held%',
  'guests never see the seats the couple holds back'
);
select throws_like(
  $$ select * from public.photo_sources $$,
  '%permission denied%',
  'guests cannot see the original landing photos'
);

-- ---------------------------------------------------------------- couples
select is(
  public.get_invitation('demo-couple') -> 'guest' ->> 'name',
  'Jean Dupont & Marie Dupont',
  'a couple invitation shows both names'
);
select is(
  (public.submit_rsvp('demo-couple', true, 2, false, true, true, false) ->> 'attendees')::int,
  1,
  'a couple can answer for one person only'
);
select throws_like(
  $$ select public.submit_rsvp('demo-couple', true, 2, false, true, false, false) $$,
  '%attendees_invalid%',
  'accepting with nobody present is refused'
);

-- ---------------------------------------------------------------- donations
select pg_temp.as_owner();
select is(
  (select pay_provider_1 || '/' || pay_provider_2 from public.settings),
  (select case when pay_number_1 = '656952779' then 'orange/mtn' else 'mtn/orange' end from public.settings),
  '656952779 is Orange Money and 678653656 MTN Mobile Money'
);
select pg_temp.as_anon();
select lives_ok(
  $$ select public.announce_donation('demo', 'orange', 25000, 'Avec toute notre affection') $$,
  'a guest can tell the couple they sent a gift of money'
);
select throws_like(
  $$ select public.announce_donation('demo', 'wave', 1000, '') $$,
  '%method_invalid%',
  'only the configured networks are accepted'
);
select throws_like(
  $$ select * from public.gift_donations $$,
  '%permission denied%',
  'guests cannot read the announced gifts'
);

-- ---------------------------------------------------------------- gifts
-- Shared registry: any number of guests per gift, any number of gifts per guest.
select pg_temp.as_owner();
insert into public.registry_gifts (title_fr, sort) values ('Test 5', 5), ('Test 6', 6);
create temp table gift as select id from public.registry_gifts where title_fr = 'Service de table en porcelaine';
create temp table all_gifts as select id from public.registry_gifts;
grant select on gift, all_gifts to anon;
select pg_temp.as_anon();
select lives_ok(
  $$ select public.reserve_gift('demo', (select id from gift)) $$,
  'a gift can be reserved'
);
select lives_ok(
  $$ select public.reserve_gift('demo-ami', (select id from gift)) $$,
  'a second guest can reserve the same gift'
);
select is(
  (select (e ->> 'taken')::int from jsonb_array_elements(public.get_registry('demo')) e
    where (e ->> 'id')::uuid = (select id from gift)),
  2,
  'the list shows that 2 guests reserved it'
);
select lives_ok(
  $$ select public.reserve_gift('demo', id) from all_gifts $$,
  'a guest can reserve more than 5 gifts'
);

-- ---------------------------------------------------------------- photos & dress
-- Photos marked for the introduction appear there only; none marked = the first three in both.
select pg_temp.as_owner();
delete from public.gallery_photos;
update public.settings set show_intro = true, show_gallery = true;
insert into public.gallery_photos (path, sort, featured) values
  ('gallery/t1.jpg', 1, false), ('gallery/t2.jpg', 2, false),
  ('gallery/t3.jpg', 3, true), ('gallery/t4.jpg', 4, false);
select pg_temp.as_anon();
select is(
  (select jsonb_agg(e ->> 'path') from jsonb_array_elements(public.get_invitation('demo') -> 'intro_photos') e),
  '["gallery/t3.jpg"]'::jsonb,
  'only the photo marked for the introduction is shown there'
);
select is(
  (select jsonb_agg(e ->> 'path' order by e ->> 'path') from jsonb_array_elements(public.get_invitation('demo') -> 'gallery') e),
  '["gallery/t1.jpg", "gallery/t2.jpg", "gallery/t4.jpg"]'::jsonb,
  'the gallery leaves out the introduction photo'
);
select pg_temp.as_owner();
update public.gallery_photos set featured = false;
select pg_temp.as_anon();
select is(
  (select jsonb_agg(e ->> 'path') from jsonb_array_elements(public.get_invitation('demo') -> 'intro_photos') e),
  '["gallery/t1.jpg", "gallery/t2.jpg", "gallery/t3.jpg"]'::jsonb,
  'with none marked, the introduction uses the first three'
);
select is(
  jsonb_array_length(public.get_invitation('demo') -> 'gallery'),
  4,
  'with none marked, the gallery shows every photo'
);
select isnt(
  public.get_invitation('demo') -> 'settings' ->> 'dress_yaounde_fr',
  '',
  'the elegant-attire text reaches the guest'
);

-- ------------------------------------------- a table chosen when adding a guest
select pg_temp.as_admin();
insert into public.tables (name, capacity) values ('Test-T', 3);
insert into public.guests (kind, name, partner_name, token, table_id)
  values ('couple', 'Ama', 'Kofi', 'tt-couple', (select id from public.tables where name = 'Test-T'));
select pg_temp.as_owner();
select is(private.used_seats((select id from public.tables where name = 'Test-T')), 2,
  'an unanswered couple given a table reserves its 2 seats');
select pg_temp.as_admin();
select throws_like(
  $$ insert into public.guests (kind, name, partner_name, token, table_id)
       values ('couple', 'Ebo', 'Esi', 'tt-couple2', (select id from public.tables where name = 'Test-T')) $$,
  '%table_full%',
  'a couple cannot be added at a table with only 1 seat left'
);
insert into public.guests (name, token, table_id)
  values ('Solo', 'tt-solo', (select id from public.tables where name = 'Test-T'));
select throws_like(
  $$ update public.guests set kind = 'couple', partner_name = 'Plus' where token = 'tt-solo' $$,
  '%table_full%',
  'turning a seated guest into a couple is checked against the table'
);
select pg_temp.as_anon();
select is(public.get_invitation('tt-couple') -> 'table', 'null'::jsonb,
  'before replying, the guest does not see their table');
select public.submit_rsvp(p_token => 'tt-couple', p_attending => true, p_attendees => 2,
  p_traditional => false, p_yaounde => true, p_main_present => true, p_partner_present => true);
select is(public.get_invitation('tt-couple') -> 'table', '{"name": "Test-T"}'::jsonb,
  'after accepting for Yaoundé, the guest sees their table');
select public.submit_rsvp(p_token => 'tt-couple', p_attending => false, p_attendees => 0);
select pg_temp.as_owner();
select is((select table_id from public.guests where token = 'tt-couple'), null,
  'declining frees the table');

-- ------------------------------------------------------- permanent deletion
insert into public.wishes (guest_id, author_name, message)
  select id, 'Ama', 'Félicitations' from public.guests where token = 'tt-couple';
insert into public.rapa_orders (guest_id, customer_name, phone, quantity, unit_price, total, payment_number)
  select id, 'Ama', '677123456', 1, 5000, 5000, '656952779' from public.guests where token = 'tt-couple';
select pg_temp.as_admin();
select is(public.purge_guest((select id from public.guests where token = 'tt-couple')), false,
  'an invitation that is not removed cannot be deleted permanently');
update public.guests set deleted_at = now() where token = 'tt-couple';
create temp table tt_ids on commit drop as select id from public.guests where token = 'tt-couple';
grant select on tt_ids to anon, authenticated;
select pg_temp.as_anon();
select throws_like(
  $$ select public.purge_guest((select id from tt_ids)) $$,
  '%permission denied%',
  'a guest cannot delete an invitation'
);
select pg_temp.as_admin();
select is(public.purge_guest((select id from tt_ids)), true,
  'a removed invitation can be deleted permanently');
select pg_temp.as_owner();
select is((select count(*)::int from public.guests where id = (select id from tt_ids)), 0,
  'the invitation is gone');
select is((select count(*)::int from public.rsvps r join tt_ids on r.guest_id = tt_ids.id)
        + (select count(*)::int from public.wishes w join tt_ids on w.guest_id = tt_ids.id), 0,
  'its reply and wishes are erased with it');
select is((select guest_id from public.rapa_orders where customer_name = 'Ama' and phone = '677123456'), null,
  'its Rapa order is kept, unlinked');

select * from finish();
rollback;
