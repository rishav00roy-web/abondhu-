-- "Same dealer as last time": a returning customer can ask for the dealer who
-- finished their last pickup. That dealer alone sees the new booking for the
-- first 30 minutes; after that every dealer covering the pincode sees it, as usual.
-- Safe to run more than once.

alter table public.pickups
  add column if not exists preferred_vendor_id uuid references public.vendors(id),
  -- When the other dealers in the area were told, after the asked-for dealer's turn ran out.
  add column if not exists others_told_at timestamptz;

-- The customer may set it when booking; nobody can change it afterwards from the browser.
grant insert (preferred_vendor_id) on public.pickups to authenticated;

-- ---------------------------------------------------------------------------
-- Who may see and take an open pickup. Keep '30 minutes' in step with
-- FIRST_PICK_MINUTES in src/lib/dealer-alert.ts (a test checks they match).
-- ---------------------------------------------------------------------------
create or replace function public.open_to_me(p_pincode char(6), p_preferred uuid, p_requested_at timestamptz) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.vendor_service_areas a where a.vendor_id = auth.uid() and a.pincode = p_pincode)
     and (p_preferred is null or p_preferred = auth.uid() or p_requested_at < now() - interval '30 minutes');
$$;
revoke execute on function public.open_to_me(char, uuid, timestamptz) from public, anon;
grant execute on function public.open_to_me(char, uuid, timestamptz) to authenticated;

drop policy if exists pickups_vendor_read on public.pickups;
create policy pickups_vendor_read on public.pickups for select to authenticated using (
  vendor_id = auth.uid()
  or (status = 'requested' and public.is_approved_vendor()
      and public.open_to_me(pincode, preferred_vendor_id, requested_at))
);

create or replace function public.accept_pickup(p_id uuid) returns public.pickups
language plpgsql security definer set search_path = public as $$
declare
  result public.pickups;
begin
  if not public.is_approved_vendor() then
    raise exception 'only approved vendors can accept pickups';
  end if;
  perform set_config('abondhu.accepting', 'on', true);
  update public.pickups p
     set vendor_id = auth.uid(), status = 'accepted', accepted_at = now()
   where p.id = p_id
     and p.status = 'requested'
     and public.open_to_me(p.pincode, p.preferred_vendor_id, p.requested_at)
  returning p.* into result;
  perform set_config('abondhu.accepting', 'off', true);
  if result.id is null then
    raise exception 'pickup is no longer available';
  end if;
  return result;
end $$;
revoke all on function public.accept_pickup(uuid) from public, anon;
grant execute on function public.accept_pickup(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- The dealer a customer can ask for again: the one who finished their latest
-- pickup, while still approved and not blocked. Returns no row otherwise.
-- ---------------------------------------------------------------------------
create or replace function public.my_last_dealer()
returns table (vendor_id uuid, name text, pincodes text[])
language sql stable security definer set search_path = public as $$
  select v.id, coalesce(nullif(trim(v.business_name), ''), nullif(trim(pr.full_name), ''), 'Your last dealer'),
         array(select a.pincode::text from public.vendor_service_areas a where a.vendor_id = v.id order by 1)
    from public.pickups p
    join public.vendors v on v.id = p.vendor_id and v.status = 'approved'
    join public.profiles pr on pr.id = v.id and not pr.is_blocked
   where p.customer_id = auth.uid() and p.status = 'completed'
   order by p.completed_at desc nulls last
   limit 1;
$$;
revoke execute on function public.my_last_dealer() from public, anon;
grant execute on function public.my_last_dealer() to authenticated;

-- A booking may only ask for a dealer who finished a pickup for this customer,
-- is still approved and covers the pincode. Anything else is quietly dropped,
-- so the booking still goes to every dealer in the area.
create or replace function public.pickups_check_preferred() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.preferred_vendor_id is not null and not (
       exists (select 1 from public.pickups p where p.customer_id = new.customer_id and p.vendor_id = new.preferred_vendor_id and p.status = 'completed')
       and exists (select 1 from public.vendors v join public.profiles pr on pr.id = v.id
                    where v.id = new.preferred_vendor_id and v.status = 'approved' and not pr.is_blocked)
       and exists (select 1 from public.vendor_service_areas a where a.vendor_id = new.preferred_vendor_id and a.pincode = new.pincode)
     ) then
    new.preferred_vendor_id := null;
  end if;
  new.others_told_at := null;
  return new;
end $$;
revoke execute on function public.pickups_check_preferred() from public, anon, authenticated;
drop trigger if exists pickups_check_preferred on public.pickups;
create trigger pickups_check_preferred before insert on public.pickups
  for each row execute function public.pickups_check_preferred();

create index if not exists pickups_waiting_preferred_idx on public.pickups(requested_at)
  where status = 'requested' and preferred_vendor_id is not null and others_told_at is null;

-- ---------------------------------------------------------------------------
-- Every 5 minutes, ask the website to tell the other dealers about pickups whose
-- asked-for dealer did not accept in time (it emails them; seeing the pickup on
-- their home screen needs nothing, the rule above opens it after 30 minutes).
-- Skipped where pg_cron/pg_net are not available (local tests).
-- ---------------------------------------------------------------------------
do $$
begin
  create extension if not exists pg_net;
  create extension if not exists pg_cron;
exception when others then
  raise notice 'pg_cron or pg_net not available, skipping the 5-minute job';
end $$;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') and exists (select 1 from pg_extension where extname = 'pg_net') then
    perform cron.schedule('abondhu-tell-other-dealers', '*/5 * * * *',
      $job$ select net.http_post(url := 'https://abondhu.com/api/pickup/release', body := '{}'::jsonb, headers := '{"Content-Type": "application/json"}'::jsonb) $job$);
  end if;
end $$;
