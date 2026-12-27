-- View-only admin ("viewer"), for example an investor looking at the dashboard.
-- A viewer can READ what the admin screens show: dealers, pickups, requests, areas and activity.
-- A viewer cannot change anything (no write policy uses this), and cannot see ID documents:
-- no Aadhaar vault, no KYC rows, no vendor-docs photos, no worker (vendor_staff) rows.
-- Give someone the role by hand:  update public.profiles set role = 'viewer' where id = '<user id>';
alter type public.user_role add value if not exists 'viewer';

-- role::text, because a new enum value cannot be used in the same transaction it was added in.
create or replace function public.can_view_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role::text in ('admin', 'viewer') and not is_blocked);
$$;
revoke all on function public.can_view_admin() from public;
grant execute on function public.can_view_admin() to authenticated;

create policy profiles_viewer_read  on public.profiles             for select to authenticated using (public.can_view_admin());
create policy addresses_viewer_read on public.addresses            for select to authenticated using (public.can_view_admin());
create policy vendors_viewer_read   on public.vendors              for select to authenticated using (public.can_view_admin());
create policy vsa_viewer_read       on public.vendor_service_areas for select to authenticated using (public.can_view_admin());
create policy pickups_viewer_read   on public.pickups              for select to authenticated using (public.can_view_admin());
create policy photos_viewer_read    on public.pickup_photos        for select to authenticated using (public.can_view_admin());
create policy audit_viewer_read     on public.audit_log            for select to authenticated using (public.can_view_admin());
create policy enquiries_viewer_read on public.enquiries            for select to authenticated using (public.can_view_admin());

-- Scrap and vehicle photos (not ID documents). Skipped on a plain Postgres without storage.
do $outer$
begin
  if not exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    raise notice 'storage schema not found, skipping';
    return;
  end if;
  execute 'drop policy if exists "scrap and vehicle photos: viewer read" on storage.objects';
  execute $p$
    create policy "scrap and vehicle photos: viewer read" on storage.objects for select to authenticated
      using (bucket_id in ('pickup-photos', 'enquiry-photos') and public.can_view_admin())
  $p$;
end
$outer$;
