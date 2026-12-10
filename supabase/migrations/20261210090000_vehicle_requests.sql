-- Old vehicle scrapping requests (/vehicle) go in the enquiries table as kind 'vehicle':
-- org_name holds the registration number, org_type the kind of vehicle, plus the pincode.
-- The team calls back; papers and licences are handled by email. Only widens checks. Safe to run more than once.

alter table public.enquiries drop constraint if exists enquiries_kind_check;
alter table public.enquiries add constraint enquiries_kind_check check (kind in ('business', 'society', 'contact', 'vehicle'));

alter table public.enquiries drop constraint if exists enquiries_request_fields;
alter table public.enquiries add constraint enquiries_request_fields check (
  kind = 'contact'
  or (kind = 'vehicle' and org_name is not null and org_type is not null and pincode is not null)
  or (org_name is not null and pincode is not null and frequency is not null)
);
