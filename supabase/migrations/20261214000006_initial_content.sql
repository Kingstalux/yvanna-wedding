-- =============================================================================
-- Migration 6: the wedding's starting content (also applied in production)
--
-- Real information supplied by the couple: names, dates, venues, payment
-- details. Texts marked "provisoire" are placeholders the couple replaces
-- from the studio. Nothing here invents an address, a dress code or a
-- Mobile Money operator.
-- =============================================================================

insert into public.settings (
  id, first_name, second_name, countdown_at,
  pay_holder, pay_number_1, pay_number_2,
  intro_fr, intro_en, letter_fr, letter_en,
  rapa_description_fr, rapa_description_en,
  wa_template_fr, wa_template_en
) values (
  true, 'Maxwell', 'Yvanna', '2027-02-13 12:00:00+01',
  'TIKOU DJUIFFO YVANNA', '656952779', '678653656',
  -- intro (provisoire)
  'Deux histoires, deux familles, un même chemin. Après des années de rires partagés, de rêves murmurés et de promesses tenues, nous avons choisi de nous dire oui, entourés de celles et ceux qui comptent le plus pour nous.',
  'Two stories, two families, one road. After years of shared laughter, whispered dreams and promises kept, we have chosen to say yes, surrounded by the people who matter most to us.',
  -- couple''s message (provisoire)
  E'Il y a des instants que l''on rêve longtemps avant de les vivre. Celui-ci en fait partie, et il n''aurait pas la même saveur sans vous.\n\nVous avez été là dans les saisons calmes comme dans les grandes joies ; vous avez cru en nous, parfois avant nous. Chacun de vous a, d''une manière ou d''une autre, écrit une ligne de notre histoire.\n\nAlors, en ces jours de février, nous serions profondément heureux de vous avoir à nos côtés pour célébrer l''amour, la famille et la gratitude. Venez comme vous êtes, et restez jusqu''à la dernière danse.',
  E'Some moments are dreamt of long before they are lived. This is one of them, and it would not be the same without you.\n\nYou have stood by us in quiet seasons and in great joys; you believed in us, sometimes before we did. Each of you has, in one way or another, written a line of our story.\n\nSo, this February, we would be deeply happy to have you beside us to celebrate love, family and gratitude. Come as you are, and stay until the last dance.',
  -- Rapa
  'Pour le mariage traditionnel, nous serions honorés de vous voir porter le tissu choisi pour l''occasion. Procurez-vous votre Rapa dès maintenant : il nous unira tous, aux couleurs de la fête.',
  'For the traditional wedding, we would be honoured to see you wear the fabric chosen for the occasion. Get your Rapa now: it will unite us all in the colours of the celebration.',
  -- WhatsApp
  E'Bonjour {name},\n\nAvec une immense joie, {first} & {second} vous invitent à célébrer leur union en février 2027.\n\nVotre invitation personnelle vous attend ici :\n{link}\n\nAvec toute notre affection.',
  E'Hello {name},\n\nWith great joy, {first} & {second} invite you to celebrate their union in February 2027.\n\nYour personal invitation is waiting here:\n{link}\n\nWith all our love.'
)
on conflict (id) do nothing;


insert into public.events
  (kind, day_group, title_fr, title_en, starts_at, time_tbc, venue, city, maps_query, sort)
values
  ('traditional', 'traditional', 'Mariage traditionnel', 'Traditional wedding',
   '2027-02-13 12:00:00+01', false, 'Batcham', 'Mbouda, Cameroun',
   'Batcham, Mbouda, Cameroun', 1),
  ('civil', 'yaounde', 'Mariage civil', 'Civil wedding',
   '2027-02-20 10:00:00+01', true, 'Mairie d''Efoulan', 'Yaoundé',
   'Mairie d''Efoulan, Yaoundé, Cameroun', 2),
  ('church', 'yaounde', 'Mariage religieux', 'Church wedding',
   '2027-02-20 14:00:00+01', false, 'Église Évangélique de Nsam Efoulan', 'Yaoundé',
   'Église Évangélique Nsam Efoulan, Yaoundé, Cameroun', 3),
  ('reception', 'yaounde', 'Vin d''honneur', 'Cocktail reception',
   '2027-02-20 17:00:00+01', false, 'Avocatier Bar (Elisabeth et les Anges)', 'Terre Rouge, Yaoundé',
   'Avocatier Bar, Terre Rouge, Yaoundé, Cameroun', 4),
  ('party', 'yaounde', 'Soirée dansante', 'Evening celebration',
   '2027-02-20 20:00:00+01', false, 'Foyer Balachi', 'Scalom, Yaoundé',
   'Foyer Balachi, Scalom, Yaoundé, Cameroun', 5);


-- 30 tables named after gemstones (renamable, removable from the studio).
insert into public.tables (name, capacity, sort)
select name, 10, ord
from unnest(array[
  'Améthyste', 'Saphir', 'Émeraude', 'Rubis', 'Diamant', 'Topaze',
  'Opale', 'Perle', 'Grenat', 'Jade', 'Onyx', 'Turquoise',
  'Aigue-marine', 'Citrine', 'Péridot', 'Tourmaline', 'Lapis-lazuli', 'Ambre',
  'Corail', 'Quartz rose', 'Tanzanite', 'Spinelle', 'Agate', 'Malachite',
  'Obsidienne', 'Pierre de lune', 'Alexandrite', 'Morganite', 'Labradorite', 'Cornaline'
]) with ordinality as t(name, ord);


-- Notre histoire (provisoire: the couple writes their own chapters).
insert into public.story_chapters (title_fr, title_en, date_label_fr, date_label_en, body_fr, body_en, sort)
values
  ('La rencontre', 'The meeting', 'Le commencement', 'The beginning',
   'Il est des rencontres qui ne font pas de bruit. Un regard, un sourire, quelques mots échangés presque par hasard… et, sans que nous le sachions encore, le premier chapitre venait de s''écrire.',
   'Some meetings make no noise. A glance, a smile, a few words exchanged almost by chance… and, without knowing it yet, the first chapter had just been written.', 1),
  ('Apprendre à s''aimer', 'Learning to love', 'Les saisons', 'The seasons',
   'Puis sont venues les longues conversations, les fous rires, les silences complices. Nous avons appris à nous connaître, à nous attendre, à grandir ensemble à travers les joies comme à travers les épreuves.',
   'Then came the long conversations, the laughter, the knowing silences. We learned to know each other, to wait for each other, to grow together through joys and trials alike.', 2),
  ('La promesse', 'The promise', 'Le oui', 'The yes',
   'Un jour, la question a été posée, et la réponse s''est imposée comme une évidence. Aujourd''hui, nous écrivons la plus belle page de notre histoire, et nous voulons l''écrire avec vous.',
   'One day, the question was asked, and the answer came as naturally as breathing. Today we are writing the most beautiful page of our story, and we want to write it with you.', 3);


insert into public.gift_categories (name_fr, name_en, sort) values
  ('Cuisine', 'Kitchen', 1),
  ('Salon', 'Living room', 2),
  ('Chambre', 'Bedroom', 3),
  ('Salle de bain', 'Bathroom', 4),
  ('Maison', 'Home', 5),
  ('Voyage de noces', 'Honeymoon', 6);
