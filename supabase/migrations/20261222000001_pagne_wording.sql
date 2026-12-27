-- =============================================================================
-- Migration: the wedding fabric is "le pagne" (FR) / "traditional African
-- fabric" (EN), no longer "Rapa".
--
-- Only texts still holding a default written by an earlier migration are
-- changed: anything the couple edited in the studio is left as it is.
-- Column names (rapa_*) stay: they are internal.
-- =============================================================================

alter table public.settings alter column rapa_name_fr set default 'Le pagne du mariage';

update public.settings set rapa_name_fr = 'Le pagne du mariage'
 where rapa_name_fr = 'Le Rapa du mariage';

update public.settings set rapa_description_fr =
  'Si vous le souhaitez, portez le tissu choisi pour notre mariage. Procurez-vous votre pagne dès maintenant : il nous unira tous, aux couleurs de la fête.'
 where rapa_description_fr = 'Si vous le souhaitez, portez le tissu choisi pour notre mariage. Procurez-vous votre Rapa dès maintenant : il nous unira tous, aux couleurs de la fête.';

update public.settings set rapa_description_en =
  'If you wish, wear the traditional African fabric chosen for our wedding. Get yours now: it will unite us all in the colours of the celebration.'
 where rapa_description_en = 'If you wish, wear the fabric chosen for our wedding. Get your Rapa now: it will unite us all in the colours of the celebration.';

comment on column public.settings.dress_traditional_fr is 'Dress code, option 1: text under the wedding fabric, le pagne (FR).';
comment on column public.settings.dress_traditional_en is 'Dress code, option 1: text under the traditional African fabric (EN).';
comment on column public.settings.rapa_name_fr is 'Name of the wedding fabric shown to guests (FR), e.g. "Le pagne du mariage".';
comment on column public.settings.rapa_name_en is 'Name of the wedding fabric (EN); empty = "Traditional African fabric".';
