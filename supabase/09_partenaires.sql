-- 09 — Partenaires en deux parties
--   side = 'client' : le partenaire profite de L'Orbit (remise globale sur tous les services, commission)
--   side = 'orbit'  : L'Orbit profite du partenaire (avantage orbit_pct chez lui)
-- Nouveau droit « partenaires_clients » : voir la partie « client » et les chiffres.
-- Réexécutable sans risque.

alter table public.partners
  add column if not exists side text not null default 'client',
  add column if not exists orbit_pct numeric(5,2) not null default 0;

alter table public.partners drop constraint if exists partners_side_check;
alter table public.partners add constraint partners_side_check check (side in ('client', 'orbit'));
alter table public.partners drop constraint if exists partners_orbit_pct_check;
alter table public.partners add constraint partners_orbit_pct_check check (orbit_pct between 0 and 100);

-- La remise caisse ne vaut que pour les partenaires « client »
create or replace function public.partner_discount_guard() returns trigger language plpgsql as $$
begin
  if new.side = 'orbit' then
    new.discount_pct := 0;
    new.commission_pct := 0;
  else
    new.orbit_pct := 0;
  end if;
  return new;
end $$;

drop trigger if exists partners_discount_guard on public.partners;
create trigger partners_discount_guard before insert or update on public.partners
  for each row execute function public.partner_discount_guard();

-- Le droit « partenaires_clients » n'est donné à aucun grade : à cocher dans Réglages › Grades.
