-- 1. Guests no longer see who shares their table: the names are never sent.
create or replace function private.table_json(p_guest uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('name', t.name)
  from public.guests g
  join public.rsvps r on r.guest_id = g.id and r.attending and coalesce(r.attend_yaounde, false)
  join public.tables t on t.id = g.table_id
  cross join public.settings s
  where g.id = p_guest and s.show_table;
$$;

alter table public.settings drop column show_tablemates;

-- 2. The dress code is a free choice, the wedding Rapa or an elegant outfit,
--    on any day. The two per-day columns now hold the two options' texts.
comment on column public.settings.dress_traditional_fr is 'Dress code, option 1: text under the wedding Rapa (FR).';
comment on column public.settings.dress_traditional_en is 'Dress code, option 1: text under the wedding Rapa (EN).';
comment on column public.settings.dress_yaounde_fr is 'Dress code, option 2: elegant attire (FR).';
comment on column public.settings.dress_yaounde_en is 'Dress code, option 2: elegant attire (EN).';

-- Only texts still at their original wording change; the couple's own edits stay.
update public.settings set
  dress_yaounde_fr = 'Une tenue élégante, aux couleurs de notre mariage si vous le souhaitez : violet et or, avec l''ivoire en touche délicate.',
  dress_yaounde_en = 'An elegant outfit, in our wedding colours if you wish: purple and gold, with ivory as a soft accent.'
where dress_yaounde_fr = 'Tenue de soirée élégante. Nous serions ravis de vous voir aux couleurs de notre mariage — violet et or — avec l''ivoire en touche délicate.'
  and dress_yaounde_en = 'Elegant formal attire. We would love to see you in our wedding colours — purple and gold — with ivory as a soft accent.';

update public.settings set
  rapa_description_fr = 'Si vous le souhaitez, portez le tissu choisi pour notre mariage. Procurez-vous votre Rapa dès maintenant : il nous unira tous, aux couleurs de la fête.',
  rapa_description_en = 'If you wish, wear the fabric chosen for our wedding. Get your Rapa now: it will unite us all in the colours of the celebration.'
where rapa_description_fr = 'Pour le mariage traditionnel, nous serions honorés de vous voir porter le tissu choisi pour l''occasion. Procurez-vous votre Rapa dès maintenant : il nous unira tous, aux couleurs de la fête.'
  and rapa_description_en = 'For the traditional wedding, we would be honoured to see you wear the fabric chosen for the occasion. Get your Rapa now: it will unite us all in the colours of the celebration.';
