-- =============================================================
-- 10 — Tablette publique
--   · comptes clients (nom prénom RP, numéro, mot de passe)
--   · demandes d'abonnement aux cartes Silver / Gold
--   · réservations venant de la tablette (statut « demande »)
--   · soirées « boîte de nuit » ou « autre »
--   · avantages compris dans chaque carte (réservations offertes par mois)
-- Réexécutable sans risque.
-- =============================================================

-- Comptes clients de la tablette publique
create table if not exists public.clients (
  id            uuid primary key default gen_random_uuid(),
  full_name     text not null,
  phone         text not null,
  password_hash text not null,
  created_at    timestamptz not null default now()
);
create unique index if not exists clients_phone_idx on public.clients (phone);
create index if not exists clients_name_idx on public.clients (lower(full_name));

-- Type de soirée : seules les soirées « club » ouvrent la réservation des espaces VIP
alter table public.events add column if not exists kind text not null default 'club';
alter table public.events drop constraint if exists events_kind_check;
alter table public.events add constraint events_kind_check check (kind in ('club', 'autre'));

-- Cartes : lien vers le compte client + avantages compris
alter table public.member_cards add column if not exists client_id uuid references public.clients(id) on delete set null;
create index if not exists member_cards_client_idx on public.member_cards (client_id);

-- included : [{ "product_id": "...", "qty": 1 }] — qty en unités, ou en minutes pour une salle à la minute
alter table public.member_tiers add column if not exists included jsonb not null default '[]';

-- Demandes d'abonnement
create table if not exists public.card_requests (
  id           uuid primary key default gen_random_uuid(),
  client_id    uuid not null references public.clients(id) on delete cascade,
  tier         text not null references public.member_tiers(tier),
  social_score int  not null default 0 check (social_score >= 0),
  status       text not null default 'demande' check (status in ('demande', 'acceptee', 'refusee', 'activee')),
  card_id      uuid references public.member_cards(id) on delete set null,
  handled_by   uuid references public.profiles(id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists card_requests_status_idx on public.card_requests (status, created_at desc);

-- Réservations : origine, client, carte et quantité offerte par l'abonnement
alter table public.reservations add column if not exists client_id uuid references public.clients(id) on delete set null;
alter table public.reservations add column if not exists card_id uuid references public.member_cards(id) on delete set null;
alter table public.reservations add column if not exists included_qty int not null default 0;
alter table public.reservations add column if not exists source text not null default 'equipe';
alter table public.reservations drop constraint if exists reservations_source_check;
alter table public.reservations add constraint reservations_source_check check (source in ('equipe', 'tablette'));
create index if not exists resa_client_idx on public.reservations (client_id);
create index if not exists resa_status_idx on public.reservations (status);

-- Nouveau statut « facturée » : demande → acceptée → facturée → en cours → clôturée
alter table public.reservations drop constraint if exists reservations_status_check;
alter table public.reservations add constraint reservations_status_check
  check (status in ('en_attente', 'confirmee', 'facturee', 'arrivee', 'terminee', 'annulee'));

-- L'encaissement fait passer la réservation en « facturée »
create or replace function public.settle_reservation(p_employee uuid, p_id uuid, p_payment text default 'especes')
returns uuid
language plpgsql set search_path = public
as $$
declare
  r      public.reservations%rowtype;
  v_sale uuid;
begin
  if public.employee_level(p_employee) < 1 then raise exception 'Accès refusé'; end if;
  if p_payment not in ('especes','banque') then raise exception 'Moyen de paiement invalide'; end if;

  select * into r from public.reservations where id = p_id for update;
  if not found then raise exception 'Réservation introuvable'; end if;
  if r.sale_id is not null then raise exception 'Réservation déjà encaissée'; end if;
  if r.status = 'annulee' then raise exception 'Réservation annulée'; end if;
  if r.price <= 0 then raise exception 'Indiquez un prix avant d''encaisser'; end if;

  insert into public.sales (employee_id, source, payment_method, reservation_id, customer_name, subtotal, discount, total)
  values (p_employee, 'reservation', p_payment, r.id, r.customer_name, r.price, 0, r.price)
  returning id into v_sale;

  insert into public.sale_items (sale_id, product_id, name, category, pricing, unit_price, qty, line_total)
  select v_sale, r.product_id, r.space, p.category, 'unit', r.price, 1, r.price
  from (select 1) x left join public.products p on p.id = r.product_id;

  update public.reservations
     set sale_id = v_sale,
         status  = case when status in ('en_attente','confirmee') then 'facturee' else status end
   where id = r.id;
  return v_sale;
end;
$$;

-- Avantages par défaut (modifiables dans Réglages › Cartes membres)
update public.member_tiers t set included = coalesce((
  select jsonb_agg(jsonb_build_object('product_id', p.id, 'qty', x.qty))
  from (values ('gold', 'Balcon Cinéma', 1), ('black', 'Carré', 1), ('black', 'Salle à thème', 120)) as x(tier, name, qty)
  join public.products p on p.name = x.name
  where x.tier = t.tier
), '[]')
where t.included = '[]'::jsonb;

-- Verrouillage identique au reste : seul le serveur (service_role) accède
alter table public.clients       enable row level security;
alter table public.card_requests enable row level security;
revoke all on public.clients, public.card_requests from anon, authenticated;
grant all on public.clients, public.card_requests to service_role;
