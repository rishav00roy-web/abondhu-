-- Follow-ups to 20261203090000_lock_after_sending.sql from its second review. Run this AFTER that file.
--   1. A phone number goes on a profile only once its login code is verified. Requesting a code for
--      a number nobody has yet no longer reserves it on an account nobody has proved.
--   2. When a verified login phone changes to a new verified number, the profile follows.
--   3. A verified number the profile can't hold (not an Indian +91 mobile) stays off the profile,
--      instead of making the login fail with a database error.

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  login_phone text := '+' || ltrim(coalesce(new.phone, ''), '+');
begin
  if new.phone_confirmed_at is null or login_phone !~ '^\+91[6-9][0-9]{9}$' then
    login_phone := null;
  end if;
  if login_phone is not null then
    -- Someone else only typed this number; the verified owner gets it.
    update public.profiles set phone = null where phone = login_phone and id <> new.id;
  end if;
  insert into public.profiles(id, phone, email)
  values (new.id, login_phone, new.email)
  on conflict (id) do nothing;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create or replace function public.handle_phone_confirmed() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  login_phone text := '+' || ltrim(new.phone, '+');
begin
  if login_phone !~ '^\+91[6-9][0-9]{9}$' then
    return new;
  end if;
  update public.profiles set phone = null where phone = login_phone and id <> new.id;
  update public.profiles set phone = login_phone where id = new.id;
  return new;
end $$;
revoke execute on function public.handle_phone_confirmed() from public, anon, authenticated;

-- Fires when a code is first verified, and when a verified account's phone changes (Supabase only
-- writes the new number to auth.users.phone after that number's code is verified).
drop trigger if exists on_auth_phone_confirmed on auth.users;
create trigger on_auth_phone_confirmed after update of phone, phone_confirmed_at on auth.users
  for each row when (
    new.phone_confirmed_at is not null and coalesce(new.phone, '') <> ''
    and (old.phone_confirmed_at is null or old.phone is distinct from new.phone)
  )
  execute function public.handle_phone_confirmed();
