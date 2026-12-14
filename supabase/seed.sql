-- =============================================================================
-- LOCAL DEVELOPMENT ONLY. Loaded by `npm run db:reset` on the Docker database.
-- `supabase db push` never sends this file to production.
--
-- Studio login:  admin@local.test  /  local-admin-2027
-- Test invitations:
--   /i/demo         Famille Kamga, 1 place, no reply yet
--   /i/demo-oui     Paul & Marie (couple), accepted, table Améthyste
--   /i/demo-non     Sandrine, declined
--   /i/demo-trad    Tante Odile, traditional wedding only
--   /i/demo-ami     Jean-Claude, accepted (Yaoundé only), table Améthyste
-- Saphir holds 2 seats back ("Officiants").
--   /i/demo-couple  Jean & Marie Dupont (couple invitation, English), no reply yet
-- =============================================================================

-- The couple's local studio account.
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
) values (
  '00000000-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111',
  'authenticated', 'authenticated', 'admin@local.test',
  extensions.crypt('local-admin-2027', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
);
insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
values (
  gen_random_uuid(), '11111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111',
  '{"sub":"11111111-1111-1111-1111-111111111111","email":"admin@local.test","email_verified":true}',
  'email', now(), now(), now()
);
insert into public.admins (user_id) values ('11111111-1111-1111-1111-111111111111');

-- A deadline far enough away for testing.
update public.settings set rsvp_deadline = '2027-01-31';

insert into public.guests (id, name, phone, token, scope) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'Famille Kamga', '237690000001', 'demo', 'all'),
  ('aaaaaaaa-0000-0000-0000-000000000003', 'Sandrine', '237690000003', 'demo-non', 'all'),
  ('aaaaaaaa-0000-0000-0000-000000000004', 'Tante Odile', null, 'demo-trad', 'traditional'),
  ('aaaaaaaa-0000-0000-0000-000000000005', 'Jean-Claude', '237690000005', 'demo-ami', 'all');
insert into public.guests (id, kind, name, phone, partner_name, partner_phone, token) values
  ('aaaaaaaa-0000-0000-0000-000000000002', 'couple', 'Paul', '237690000002', 'Marie', '237690000008', 'demo-oui');

insert into public.guests (id, kind, name, phone, partner_name, partner_phone, token, lang) values
  ('aaaaaaaa-0000-0000-0000-000000000006', 'couple', 'Jean Dupont', '237690000006',
   'Marie Dupont', '237690000007', 'demo-couple', 'en');

-- Seated by hand at Améthyste first, so the automatic seating keeps them there.
update public.guests set table_id = (select id from public.tables where name = 'Améthyste')
 where token in ('demo-oui', 'demo-ami');

update public.tables set held_seats = 2, held_note = 'Officiants' where name = 'Saphir';

insert into public.rsvps (guest_id, attending, attendees, attend_traditional, attend_yaounde, main_present, partner_present) values
  ('aaaaaaaa-0000-0000-0000-000000000002', true, 2, true, true, true, true),
  ('aaaaaaaa-0000-0000-0000-000000000003', false, 0, false, false, null, null),
  ('aaaaaaaa-0000-0000-0000-000000000005', true, 1, false, true, null, null);

insert into public.registry_gifts (title_fr, title_en, description_fr, category_id, sort) values
  ('Service de table en porcelaine', 'Porcelain dinner set', 'Douze couverts, blanc et or.',
   (select id from public.gift_categories where name_fr = 'Cuisine'), 1),
  ('Robot pâtissier', 'Stand mixer', 'Pour les gâteaux du dimanche.',
   (select id from public.gift_categories where name_fr = 'Cuisine'), 2),
  ('Parure de lit', 'Bed linen set', 'Coton égyptien, deux places.',
   (select id from public.gift_categories where name_fr = 'Chambre'), 3),
  ('Participation au voyage de noces', 'Honeymoon contribution', 'Un souvenir à deux, quelque part au soleil.',
   (select id from public.gift_categories where name_fr = 'Voyage de noces'), 4);

insert into public.gift_reservations (gift_id, guest_id)
select id, 'aaaaaaaa-0000-0000-0000-000000000002' from public.registry_gifts where title_fr = 'Robot pâtissier';

insert into public.wishes (guest_id, author_name, message, status, source) values
  ('aaaaaaaa-0000-0000-0000-000000000002', 'Paul & Marie', 'Que votre amour grandisse chaque jour davantage. Nous avons tellement hâte de célébrer avec vous !', 'approved', 'rsvp'),
  ('aaaaaaaa-0000-0000-0000-000000000003', 'Sandrine', 'Je serai avec vous par le cœur. Tous mes vœux de bonheur !', 'approved', 'rsvp'),
  ('aaaaaaaa-0000-0000-0000-000000000005', 'Jean-Claude', 'Félicitations à vous deux, que Dieu bénisse votre foyer.', 'approved', 'rsvp');
