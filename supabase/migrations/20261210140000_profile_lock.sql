-- While a pickup is booked and not finished, customers cannot change their own details:
-- the dealer is coming to that person, with that number. Server routes check the same rule
-- (see requireNoOpenPickup). Logins, admins and the server are not affected: only a customer's own browser.
create or replace function public.profile_locked_while_booked() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() = new.id
     and (new.full_name, new.phone, new.email, new.whatsapp, new.date_of_birth, new.gender)
         is distinct from (old.full_name, old.phone, old.email, old.whatsapp, old.date_of_birth, old.gender)
     and exists (select 1 from public.pickups where customer_id = new.id and status not in ('completed', 'cancelled'))
  then
    raise exception 'Your details cannot change while a pickup is booked.' using hint = 'pickup_open';
  end if;
  return new;
end $$;
revoke execute on function public.profile_locked_while_booked() from public, anon, authenticated;

create trigger profiles_locked_while_booked before update on public.profiles
  for each row execute function public.profile_locked_while_booked();
