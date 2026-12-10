-- Vehicle requests carry a photo of the vehicle (required on the /vehicle form).
-- Uploaded by the server (service role) to a private bucket; only admins can read it.
alter table public.enquiries add column if not exists photo_path text;

do $outer$
begin
  if not exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    raise notice 'storage schema not found, skipping bucket';
    return;
  end if;
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('enquiry-photos', 'enquiry-photos', false, 5242880, array['image/jpeg','image/png','image/webp'])
  on conflict (id) do nothing;
  execute 'drop policy if exists "enquiry photos: admin read" on storage.objects';
  execute $p$
    create policy "enquiry photos: admin read" on storage.objects for select to authenticated
      using (bucket_id = 'enquiry-photos' and public.is_admin())
  $p$;
end
$outer$;
