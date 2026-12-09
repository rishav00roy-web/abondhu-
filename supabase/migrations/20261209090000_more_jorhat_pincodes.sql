-- More Jorhat district pincodes (India Post post office lists, checked 2026-12-09).
-- The booking map returns these around Jorhat (e.g. 785013 near Assam Agricultural University),
-- and booking refuses a pincode that is not here. Majuli's pincodes are left out: it is its own district.
-- Safe to run more than once: existing rows are switched on and keep their area names.
insert into public.pincodes (pincode, town_id, area_name, is_active)
select v.pincode, t.id, v.area, true
from (values
  ('785009', 'Na-Ali Dhekiajuli'),
  ('785013', 'Assam Agricultural University'),
  ('785015', 'Korokatoli'),
  ('785101', 'Baghmora'),
  ('785107', 'Kakajan'),
  ('785108', 'Kakilamukh'),
  ('785111', 'Neamatighat'),
  ('785112', 'Teok'),
  ('785616', 'Gatanga'),
  ('785617', 'Dahotia'),
  ('785630', 'Titabor'),
  ('785631', 'Mohimabari'),
  ('785632', 'Purana Titabor'),
  ('785633', 'Bandor Chaliha'),
  ('785634', 'Mariani'),
  ('785635', 'Nakachari'),
  ('785636', 'Selenghat'),
  ('785700', 'Lahdoigarh'),
  ('785704', 'ONGC Jorhat')
) as v(pincode, area)
cross join public.towns t where t.name = 'Jorhat'
on conflict (pincode) do update set is_active = true, area_name = coalesce(public.pincodes.area_name, excluded.area_name);
