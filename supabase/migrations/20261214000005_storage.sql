-- =============================================================================
-- Migration 5: file storage
--
-- "media" (public read by exact address, random file names): photos, the Rapa
-- picture and the music. Only the couple can list, upload or delete.
--
-- "rapa-proofs" (PRIVATE): payment screenshots sent with Rapa orders.
--   • A guest may upload exactly one file, at <proof_key>/proof.<ext>, where
--     proof_key is the random key returned when their order was created, while
--     that order is pending, has no proof yet and is less than 2 hours old.
--   • Guests can never read, list, replace or delete anything there.
--   • The couple reads proofs through short-lived signed URLs.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'media', 'media', true, 15 * 1024 * 1024,
  array['image/jpeg', 'image/png', 'image/webp',
        'audio/mpeg', 'audio/mp4', 'audio/aac', 'audio/x-m4a', 'audio/ogg']
)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'rapa-proofs', 'rapa-proofs', false, 8 * 1024 * 1024,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do nothing;

create policy "couple lists media" on storage.objects
  for select to authenticated using (bucket_id = 'media' and public.is_admin());
create policy "couple uploads media" on storage.objects
  for insert to authenticated with check (bucket_id = 'media' and public.is_admin());
create policy "couple replaces media" on storage.objects
  for update to authenticated
  using (bucket_id = 'media' and public.is_admin())
  with check (bucket_id = 'media' and public.is_admin());
create policy "couple deletes media" on storage.objects
  for delete to authenticated using (bucket_id = 'media' and public.is_admin());

-- May a guest upload this object name as a payment proof?
create function private.proof_upload_allowed(p_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  key_text text := split_part(p_name, '/', 1);
  k uuid;
begin
  if p_name !~ '^[0-9a-f-]{36}/proof\.(jpg|jpeg|png|webp|pdf)$' then
    return false;
  end if;
  begin
    k := key_text::uuid;
  exception when invalid_text_representation then
    return false;
  end;
  return exists (
    select 1 from public.rapa_orders o
    where o.proof_key = k
      and o.status = 'pending'
      and o.proof_path is null
      and o.created_at > now() - interval '2 hours'
  ) and not exists (
    select 1 from storage.objects so
    where so.bucket_id = 'rapa-proofs' and so.name like key_text || '/%'
  );
end;
$$;
revoke execute on function private.proof_upload_allowed(text) from public;
grant execute on function private.proof_upload_allowed(text) to anon, authenticated;
grant usage on schema private to anon;

create policy "guests upload one payment proof" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'rapa-proofs' and private.proof_upload_allowed(name));

create policy "couple reads payment proofs" on storage.objects
  for select to authenticated using (bucket_id = 'rapa-proofs' and public.is_admin());
create policy "couple deletes payment proofs" on storage.objects
  for delete to authenticated using (bucket_id = 'rapa-proofs' and public.is_admin());
