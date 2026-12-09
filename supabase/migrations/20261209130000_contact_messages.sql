-- Contact form messages (/contact) go in the same enquiries table as business and
-- society requests, as kind 'contact'. A message needs only name, phone and the note.
-- Safe to run more than once.

alter table public.enquiries drop constraint if exists enquiries_kind_check;
alter table public.enquiries add constraint enquiries_kind_check check (kind in ('business', 'society', 'contact'));

alter table public.enquiries alter column org_name drop not null;
alter table public.enquiries alter column pincode drop not null;
alter table public.enquiries alter column frequency drop not null;

-- Business and society requests still need all three.
alter table public.enquiries drop constraint if exists enquiries_request_fields;
alter table public.enquiries add constraint enquiries_request_fields check (
  kind = 'contact' or (org_name is not null and pincode is not null and frequency is not null)
);
alter table public.enquiries drop constraint if exists enquiries_contact_note;
alter table public.enquiries add constraint enquiries_contact_note check (kind <> 'contact' or note is not null);
