-- Customer profile: WhatsApp number, date of birth, gender, and an optional Aadhaar.
-- The Aadhaar follows the dealers' rules (see 20261110090300_aadhaar_vault.sql): the full number
-- lives only encrypted, in a table no browser can read; the profile keeps the last 4 digits.

alter table public.profiles
  add column whatsapp      text check (whatsapp ~ '^\+91[6-9][0-9]{9}$'),
  add column date_of_birth date check (date_of_birth >= '1900-01-01'),
  add column gender        text check (gender in ('female', 'male', 'other', 'unsaid')),
  add column aadhaar_last4 char(4) check (aadhaar_last4 ~ '^[0-9]{4}$');  -- written by the server only

-- The customer edits these three; aadhaar_last4 stays server-only.
grant update (whatsapp, date_of_birth, gender) on public.profiles to authenticated;

create table public.customer_aadhaar_vault (
  profile_id         uuid primary key references public.profiles(id) on delete cascade,
  aadhaar_ciphertext text not null check (aadhaar_ciphertext !~ '^[0-9 ]{12,14}$'),  -- never plain digits
  aadhaar_last4      char(4) not null check (aadhaar_last4 ~ '^[0-9]{4}$'),
  key_version        smallint not null default 1,
  consent_at         timestamptz not null,   -- customer ticked the consent box
  created_at         timestamptz not null default now()
);
alter table public.customer_aadhaar_vault enable row level security;
alter table public.customer_aadhaar_vault force row level security;
revoke all on public.customer_aadhaar_vault from anon, authenticated;

create trigger audit_customer_aadhaar_vault after insert or update or delete on public.customer_aadhaar_vault
  for each row execute function public.audit_row();

-- Keep the audit copy free of the encrypted number for all three vaults.
create or replace function public.audit_row() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  rec_id text;
  o jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
begin
  rec_id := coalesce(n->>'id', o->>'id', n->>'vendor_id', o->>'vendor_id', n->>'staff_id', o->>'staff_id', n->>'profile_id', o->>'profile_id');
  if tg_table_name in ('vendor_aadhaar_vault', 'staff_aadhaar_vault', 'customer_aadhaar_vault') then
    o := o - 'aadhaar_ciphertext' - 'aadhaar_hmac';
    n := n - 'aadhaar_ciphertext' - 'aadhaar_hmac';
  end if;
  insert into public.audit_log(actor_id, action, table_name, record_id, old_data, new_data)
  values (auth.uid(), lower(tg_op), tg_table_name, rec_id, o, n);
  return coalesce(new, old);
end $$;
revoke execute on function public.audit_row() from public, anon, authenticated;
