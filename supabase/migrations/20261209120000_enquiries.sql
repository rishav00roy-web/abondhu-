-- Requests from businesses (shops, offices, tea estates) and housing societies
-- for bulk or regular scrap pickups. Sent from /business and /societies without
-- logging in; the server (service role) saves them after checking each field.
-- Only admins can read them and mark them done. Safe to run more than once.

create table if not exists public.enquiries (
  id            uuid primary key default gen_random_uuid(),
  kind          text not null check (kind in ('business', 'society')),
  name          text not null check (char_length(name) between 1 and 100),
  phone         text not null check (phone ~ '^\+91[6-9][0-9]{9}$'),
  org_name      text not null check (char_length(org_name) between 1 and 120),
  org_type      text check (char_length(org_type) <= 60),       -- business only: shop, office, tea estate...
  homes         int  check (homes between 1 and 100000),        -- society only: about how many homes
  pincode       char(6) not null check (pincode ~ '^[1-9][0-9]{5}$'),
  address       text check (char_length(address) <= 300),
  frequency     text not null check (frequency in ('once', 'weekly', 'fortnightly', 'monthly')),
  preferred_day text check (preferred_day in ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday')),
  note          text check (char_length(note) <= 500),
  status        text not null default 'new' check (status in ('new', 'done')),
  created_at    timestamptz not null default now()
);

create index if not exists enquiries_created_idx on public.enquiries (created_at desc);
create index if not exists enquiries_phone_idx on public.enquiries (phone, created_at);

alter table public.enquiries enable row level security;

-- Browsers never write here directly; admins may only read and change the status.
revoke all on public.enquiries from anon, authenticated;
grant select, update (status) on public.enquiries to authenticated;

drop policy if exists enquiries_admin_read on public.enquiries;
create policy enquiries_admin_read on public.enquiries for select to authenticated using (public.is_admin());

drop policy if exists enquiries_admin_update on public.enquiries;
create policy enquiries_admin_update on public.enquiries for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
