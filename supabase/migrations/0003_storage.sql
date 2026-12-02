-- =====================================================================
-- Motive AI — 0003: private storage bucket for user media
-- Files are stored as  <user_id>/<folder>/<uuid>.<ext>
-- A user can only touch objects inside their own <user_id>/ folder.
-- Images are served to the browser through short-lived signed URLs.
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'vehicle-media',
  'vehicle-media',
  false,
  5242880, -- 5 MB
  array['image/jpeg','image/png','image/webp','application/pdf']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "media select own folder" on storage.objects
  for select to authenticated
  using (bucket_id = 'vehicle-media' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "media insert own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'vehicle-media' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "media update own folder" on storage.objects
  for update to authenticated
  using (bucket_id = 'vehicle-media' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "media delete own folder" on storage.objects
  for delete to authenticated
  using (bucket_id = 'vehicle-media' and (storage.foldername(name))[1] = auth.uid()::text);
