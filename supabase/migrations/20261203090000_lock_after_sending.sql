-- Fixes from the 2026-11-13 security review (first in PR #17, redone on today's schema).
--   1. Once an application is sent, the vendor can no longer change what the admin
--      checks: service areas and photo records. They can again only after a rejection.
--   2. A mobile number that was only typed in (never verified by a login code)
--      can no longer block the real owner from logging in with that phone.
-- (The review's "3 waiting pickups" limit is already in 20261125090000_limits.sql.)

-- ---------------------------------------------------------------------------
-- 1. Lock the checked parts of an application
-- ---------------------------------------------------------------------------
create or replace function public.vendor_can_edit() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.vendors where id = auth.uid() and status in ('draft', 'rejected'));
$$;
revoke execute on function public.vendor_can_edit() from public, anon;
grant execute on function public.vendor_can_edit() to authenticated;

-- Service areas: anyone can read their own; changes only while editable.
drop policy vsa_own on public.vendor_service_areas;
create policy vsa_read on public.vendor_service_areas for select to authenticated
  using (vendor_id = auth.uid() or public.is_admin());
create policy vsa_own_insert on public.vendor_service_areas for insert to authenticated
  with check (vendor_id = auth.uid() and public.vendor_can_edit());
create policy vsa_own_update on public.vendor_service_areas for update to authenticated
  using (vendor_id = auth.uid() and public.vendor_can_edit())
  with check (vendor_id = auth.uid() and public.vendor_can_edit());
create policy vsa_own_delete on public.vendor_service_areas for delete to authenticated
  using (vendor_id = auth.uid() and public.vendor_can_edit());
create policy vsa_admin on public.vendor_service_areas for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Photo records (the photos themselves are uploaded by the server).
drop policy docs_own_insert on public.vendor_documents;
drop policy docs_own_delete on public.vendor_documents;
create policy docs_own_insert on public.vendor_documents for insert to authenticated
  with check (vendor_id = auth.uid() and status = 'uploaded' and public.vendor_can_edit());
create policy docs_own_delete on public.vendor_documents for delete to authenticated
  using (vendor_id = auth.uid() and status = 'uploaded' and public.vendor_can_edit());

-- Photo files: every upload and delete goes through the server, so the
-- browser may only read its own files. (Skipped on plain Postgres.)
do $outer$
begin
  if not exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    raise notice 'storage schema not found, skipping';
    return;
  end if;
  execute 'drop policy if exists "vendor docs: owner upload" on storage.objects';
  execute 'drop policy if exists "vendor docs: owner delete" on storage.objects';
end
$outer$;

-- ---------------------------------------------------------------------------
-- 2. A phone login wins over a number someone only typed, once the code is verified
-- ---------------------------------------------------------------------------
-- Supabase creates the login row when a code is *requested*, before anyone proves the phone is theirs.
-- So at sign-up a number someone else already has is left with them (the new profile starts without
-- it), and only when the code is verified (phone_confirmed_at is set) does the typed copy give way.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  login_phone text := case when new.phone is not null and new.phone <> '' then '+' || ltrim(new.phone, '+') end;
begin
  if login_phone is not null and new.phone_confirmed_at is not null then
    update public.profiles set phone = null where phone = login_phone and id <> new.id;
  end if;
  insert into public.profiles(id, phone, email)
  values (new.id, case when exists (select 1 from public.profiles where phone = login_phone) then null else login_phone end, new.email)
  on conflict (id) do nothing;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create or replace function public.handle_phone_confirmed() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  login_phone text := '+' || ltrim(new.phone, '+');
begin
  update public.profiles set phone = null where phone = login_phone and id <> new.id;
  update public.profiles set phone = login_phone where id = new.id;
  return new;
end $$;
revoke execute on function public.handle_phone_confirmed() from public, anon, authenticated;

drop trigger if exists on_auth_phone_confirmed on auth.users;
create trigger on_auth_phone_confirmed after update of phone_confirmed_at on auth.users
  for each row when (old.phone_confirmed_at is null and new.phone_confirmed_at is not null and coalesce(new.phone, '') <> '')
  execute function public.handle_phone_confirmed();
