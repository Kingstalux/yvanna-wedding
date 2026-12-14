-- Round 4: dress code per wedding day, and introduction photos that are
-- shown only in the introduction.

-- Dress code for each day, written by the couple (shown under the general
-- text). Guests receive them with the other settings in get_invitation.
alter table public.settings
  add column dress_traditional_fr text not null default '' check (char_length(dress_traditional_fr) <= 1000),
  add column dress_traditional_en text not null default '' check (char_length(dress_traditional_en) <= 1000),
  add column dress_yaounde_fr text not null default '' check (char_length(dress_yaounde_fr) <= 1000),
  add column dress_yaounde_en text not null default '' check (char_length(dress_yaounde_en) <= 1000);

update public.settings set
  dress_yaounde_fr = 'Tenue de soirée élégante. Nous serions ravis de vous voir aux couleurs de notre mariage — violet et or — avec l''ivoire en touche délicate.',
  dress_yaounde_en = 'Elegant formal attire. We would love to see you in our wedding colours — purple and gold — with ivory as a soft accent.'
where dress_yaounde_fr = '' and dress_yaounde_en = '';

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
      -- Photos marked for the introduction are shown there, not twice.
      where not (s.show_intro and p.featured)
    ), '[]'::jsonb) else '[]'::jsonb end,
    -- The introduction's photos: only those marked for it; if none is
    -- marked, the first three.
    'intro_photos', case when s.show_intro then coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', p.id, 'path', p.path, 'width', p.width, 'height', p.height,
               'caption_fr', p.caption_fr, 'caption_en', p.caption_en
             ) order by p.sort, p.created_at)
      from (
        select * from public.gallery_photos x
        where x.featured
           or not exists (select 1 from public.gallery_photos f where f.featured)
        order by x.featured desc, x.sort, x.created_at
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
