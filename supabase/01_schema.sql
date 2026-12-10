-- =============================================================
-- L'ORBIT · Compta — schéma Supabase
-- À exécuter en entier dans Supabase > SQL Editor (une seule fois),
-- puis exécuter 02_seed.sql.
--
-- Aucun compte Supabase Auth : les employés sont des lignes de public.profiles
-- (pseudo, nom RP, mot de passe hashé). Seul le serveur de l'app, avec la clé
-- secrète (service_role), lit et écrit dans la base.
-- =============================================================

create extension if not exists pgcrypto;

-- -------------------------------------------------------------
-- GRADES (rangs des employés) — niveau d'accès + règles de salaire
--   level 1 = employé · 2 = manager · 3 = direction
-- -------------------------------------------------------------
create table if not exists public.grades (
  id             uuid primary key default gen_random_uuid(),
  name           text not null unique,
  level          int  not null default 1 check (level between 1 and 3),
  commission_pct numeric(5,2)  not null default 0 check (commission_pct between 0 and 100),
  base_salary    numeric(12,2) not null default 0 check (base_salary >= 0),
  is_admin       boolean not null default false,
  sort           int not null default 0,
  created_at     timestamptz not null default now()
);

-- -------------------------------------------------------------
-- COMPTES EMPLOYÉS
-- -------------------------------------------------------------
create table if not exists public.profiles (
  id            uuid primary key default gen_random_uuid(),
  username      text not null unique,
  full_name     text not null,
  password_hash text not null,
  grade_id      uuid references public.grades(id) on delete set null,
  active        boolean not null default true,
  hired_at      date not null default current_date,
  social_score  integer not null default 0 check (social_score >= 0),
  created_at    timestamptz not null default now()
);

-- Niveau d'accès d'un employé (0 si inactif ou sans grade)
create or replace function public.employee_level(p_employee uuid)
returns int
language sql stable set search_path = public
as $$
  select coalesce((
    select g.level from public.profiles p
    join public.grades g on g.id = p.grade_id
    where p.id = p_employee and p.active
  ), 0);
$$;

-- -------------------------------------------------------------
-- CARTE : produits & prestations
-- -------------------------------------------------------------
create table if not exists public.products (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  category    text not null check (category in
                ('cocktail','sans_alcool','champagne','a_partager','dessert','collab','vip','salle','privatisation')),
  description text,
  price       numeric(12,2) not null default 0 check (price >= 0),
  pricing     text not null default 'unit' check (pricing in ('unit','minute','devis')),
  min_qty     int  not null default 1 check (min_qty >= 1),
  is_bar      boolean not null default false,   -- éligible à la remise membre "au bar"
  badges      text[] not null default '{}',
  image_url   text,
  active      boolean not null default true,
  sort        int not null default 0,
  created_at  timestamptz not null default now()
);

-- -------------------------------------------------------------
-- CARTES DE MEMBRE : niveaux
-- -------------------------------------------------------------
create table if not exists public.member_tiers (
  tier             text primary key check (tier in ('silver','gold','black')),
  label            text not null,
  price            numeric(12,2) not null check (price >= 0),
  min_score        int not null default 0,
  bar_discount_pct numeric(5,2) not null default 0,
  places           int,                       -- null = illimité
  access           text not null default 'Sur demande',
  perks            text[] not null default '{}',
  sort             int not null default 0
);

create sequence if not exists public.member_card_seq start 1;

create table if not exists public.member_cards (
  id           uuid primary key default gen_random_uuid(),
  number       text not null unique,
  holder_name  text not null,
  phone        text,
  tier         text not null references public.member_tiers(tier),
  social_score int  not null default 0,
  status       text not null default 'active' check (status in ('active','suspendue')),
  started_at   date not null default current_date,
  expires_at   date not null,
  employee_id  uuid references public.profiles(id) on delete set null,
  note         text,
  created_at   timestamptz not null default now()
);

-- -------------------------------------------------------------
-- PARTENAIRES
-- -------------------------------------------------------------
create table if not exists public.partners (
  id             uuid primary key default gen_random_uuid(),
  name           text not null,
  kind           text not null default 'Partenaire',
  contact_name   text,
  phone          text,
  discount_pct   numeric(5,2) not null default 0 check (discount_pct between 0 and 100),
  commission_pct numeric(5,2) not null default 0 check (commission_pct between 0 and 100),
  side           text not null default 'client' check (side in ('client', 'orbit')),
  orbit_pct      numeric(5,2) not null default 0 check (orbit_pct between 0 and 100),
  notes          text,
  active         boolean not null default true,
  created_at     timestamptz not null default now()
);

-- -------------------------------------------------------------
-- RÉSERVATIONS (espaces VIP, salles, privatisations)
-- -------------------------------------------------------------
create table if not exists public.reservations (
  id            uuid primary key default gen_random_uuid(),
  product_id    uuid references public.products(id) on delete set null,
  space         text not null,
  customer_name text not null,
  phone         text,
  starts_at     timestamptz not null,
  duration_min  int not null default 60 check (duration_min > 0),
  guests        int not null default 1 check (guests > 0),
  price         numeric(12,2) not null default 0 check (price >= 0),
  status        text not null default 'confirmee'
                  check (status in ('en_attente','confirmee','arrivee','terminee','annulee')),
  employee_id   uuid references public.profiles(id) on delete set null,
  sale_id       uuid,
  note          text,
  created_at    timestamptz not null default now()
);

-- -------------------------------------------------------------
-- VENTES
-- -------------------------------------------------------------
create table if not exists public.sales (
  id             uuid primary key default gen_random_uuid(),
  number         bigint generated always as identity,
  employee_id    uuid references public.profiles(id) on delete set null,
  source         text not null default 'caisse' check (source in ('caisse','reservation','carte')),
  payment_method text not null default 'especes' check (payment_method in ('especes','banque')),
  member_id      uuid references public.member_cards(id) on delete set null,
  partner_id     uuid references public.partners(id) on delete set null,
  reservation_id uuid references public.reservations(id) on delete set null,
  customer_name  text,
  note           text,
  subtotal       numeric(12,2) not null default 0,
  discount       numeric(12,2) not null default 0,
  total          numeric(12,2) not null default 0,
  voided         boolean not null default false,
  voided_by      uuid references public.profiles(id) on delete set null,
  void_reason    text,
  created_at     timestamptz not null default now()
);

alter table public.reservations
  drop constraint if exists reservations_sale_fk,
  add constraint reservations_sale_fk foreign key (sale_id) references public.sales(id) on delete set null;

create table if not exists public.sale_items (
  id           uuid primary key default gen_random_uuid(),
  sale_id      uuid not null references public.sales(id) on delete cascade,
  product_id   uuid references public.products(id) on delete set null,
  name         text not null,
  category     text,
  pricing      text not null default 'unit',
  unit_price   numeric(12,2) not null,
  qty          numeric(12,2) not null,
  discount_pct numeric(5,2) not null default 0,
  line_total   numeric(12,2) not null
);

create index if not exists sales_created_idx   on public.sales (created_at desc);
create index if not exists sales_employee_idx  on public.sales (employee_id, created_at desc);
create index if not exists sales_partner_idx   on public.sales (partner_id);
create index if not exists sale_items_sale_idx on public.sale_items (sale_id);
create index if not exists resa_starts_idx     on public.reservations (starts_at);

-- -------------------------------------------------------------
-- CHARGES
-- -------------------------------------------------------------
create table if not exists public.charges (
  id             uuid primary key default gen_random_uuid(),
  label          text not null,
  category       text not null default 'autre' check (category in
                   ('stock_bar','stock_cuisine','loyer','energie','entretien','securite','marketing','partenaire','autre')),
  amount         numeric(12,2) not null check (amount > 0),
  spent_at       date not null default current_date,
  supplier       text,
  partner_id     uuid references public.partners(id) on delete set null,
  payment_method text not null default 'banque' check (payment_method in ('especes','banque')),
  employee_id    uuid references public.profiles(id) on delete set null,
  note           text,
  created_at     timestamptz not null default now()
);
create index if not exists charges_spent_idx on public.charges (spent_at desc);

-- -------------------------------------------------------------
-- SALAIRES VERSÉS
-- -------------------------------------------------------------
create table if not exists public.salary_payments (
  id           uuid primary key default gen_random_uuid(),
  employee_id  uuid not null references public.profiles(id) on delete cascade,
  period_start date not null,
  period_end   date not null,
  sales_total  numeric(12,2) not null default 0,
  commission   numeric(12,2) not null default 0,
  base         numeric(12,2) not null default 0,
  bonus        numeric(12,2) not null default 0,
  amount       numeric(12,2) not null check (amount >= 0),
  paid_at      timestamptz not null default now(),
  paid_by      uuid references public.profiles(id) on delete set null,
  note         text
);
create index if not exists salary_paid_idx on public.salary_payments (paid_at desc);

-- =============================================================
-- FONCTIONS MÉTIER (prix recalculés côté base)
-- Appelées uniquement par le serveur de l'app, qui passe l'employé connecté.
-- =============================================================

-- Encaissement caisse
create or replace function public.create_sale(
  p_employee   uuid,
  p_items      jsonb,
  p_payment    text default 'especes',
  p_member_id  uuid default null,
  p_partner_id uuid default null,
  p_customer   text default null,
  p_note       text default null
) returns uuid
language plpgsql set search_path = public
as $$
declare
  v_sale        uuid;
  v_item        jsonb;
  v_prod        public.products%rowtype;
  v_member_pct  numeric := 0;
  v_partner_pct numeric := 0;
  v_qty         numeric;
  v_price       numeric;
  v_pct         numeric;
  v_gross       numeric;
  v_line        numeric;
  v_sub         numeric := 0;
  v_net         numeric := 0;
begin
  if public.employee_level(p_employee) < 1 then raise exception 'Accès refusé'; end if;
  if p_payment not in ('especes','banque') then raise exception 'Moyen de paiement invalide'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Le ticket est vide';
  end if;

  if p_member_id is not null then
    select t.bar_discount_pct into v_member_pct
    from public.member_cards m join public.member_tiers t on t.tier = m.tier
    where m.id = p_member_id and m.status = 'active' and m.expires_at >= current_date;
    if not found then raise exception 'Carte membre suspendue ou expirée'; end if;
  end if;

  if p_partner_id is not null then
    select discount_pct into v_partner_pct from public.partners where id = p_partner_id and active;
    if not found then raise exception 'Partenaire introuvable ou inactif'; end if;
  end if;

  insert into public.sales (employee_id, source, payment_method, member_id, partner_id, customer_name, note)
  values (p_employee, 'caisse', p_payment, p_member_id, p_partner_id,
          nullif(trim(p_customer), ''), nullif(trim(p_note), ''))
  returning id into v_sale;

  for v_item in select * from jsonb_array_elements(p_items) loop
    select * into v_prod from public.products where id = (v_item->>'product_id')::uuid and active;
    if not found then raise exception 'Produit indisponible'; end if;

    v_qty := coalesce((v_item->>'qty')::numeric, 1);
    if v_prod.pricing = 'devis' then
      v_qty   := 1;
      v_price := (v_item->>'custom_price')::numeric;
      if v_price is null or v_price <= 0 then
        raise exception '% : indiquez le montant du devis', v_prod.name;
      end if;
    else
      v_price := v_prod.price;
    end if;
    if v_qty <= 0 then raise exception '% : quantité invalide', v_prod.name; end if;
    if v_qty < v_prod.min_qty then
      raise exception '% : minimum %', v_prod.name, v_prod.min_qty;
    end if;

    v_pct   := greatest(case when v_prod.is_bar then v_member_pct else 0 end, v_partner_pct);
    v_gross := round(v_price * v_qty, 2);
    v_line  := round(v_gross * (1 - v_pct / 100), 2);

    insert into public.sale_items (sale_id, product_id, name, category, pricing, unit_price, qty, discount_pct, line_total)
    values (v_sale, v_prod.id, v_prod.name, v_prod.category, v_prod.pricing, v_price, v_qty, v_pct, v_line);

    v_sub := v_sub + v_gross;
    v_net := v_net + v_line;
  end loop;

  update public.sales set subtotal = v_sub, discount = v_sub - v_net, total = v_net where id = v_sale;
  return v_sale;
end;
$$;

-- Encaissement d'une réservation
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
         status  = case when status in ('en_attente','confirmee') then 'arrivee' else status end
   where id = r.id;
  return v_sale;
end;
$$;

-- Vente interne d'une mensualité de carte membre
create or replace function public._charge_member_month(p_employee uuid, p_card uuid, p_payment text)
returns uuid
language plpgsql set search_path = public
as $$
declare
  c      public.member_cards%rowtype;
  t      public.member_tiers%rowtype;
  v_sale uuid;
begin
  select * into c from public.member_cards where id = p_card;
  select * into t from public.member_tiers where tier = c.tier;

  insert into public.sales (employee_id, source, payment_method, member_id, customer_name, subtotal, discount, total)
  values (p_employee, 'carte', p_payment, c.id, c.holder_name, t.price, 0, t.price)
  returning id into v_sale;

  insert into public.sale_items (sale_id, name, category, pricing, unit_price, qty, line_total)
  values (v_sale, 'Carte ' || t.label || ' · 1 mois', 'carte_membre', 'unit', t.price, 1, t.price);
  return v_sale;
end;
$$;

-- Création d'une carte de membre + 1er mois encaissé
create or replace function public.create_member_card(
  p_employee uuid,
  p_holder   text,
  p_phone    text,
  p_tier     text,
  p_score    int,
  p_payment  text default 'especes',
  p_note     text default null
) returns uuid
language plpgsql set search_path = public
as $$
declare
  t      public.member_tiers%rowtype;
  v_lvl  int := public.employee_level(p_employee);
  v_used int;
  v_id   uuid;
begin
  if v_lvl < 1 then raise exception 'Accès refusé'; end if;
  if p_payment not in ('especes','banque') then raise exception 'Moyen de paiement invalide'; end if;
  if nullif(trim(p_holder), '') is null then raise exception 'Nom du membre requis'; end if;

  select * into t from public.member_tiers where tier = p_tier;
  if not found then raise exception 'Niveau de carte inconnu'; end if;
  if p_tier = 'black' and v_lvl < 3 then
    raise exception 'La carte Black est attribuée par la Direction uniquement';
  end if;
  if coalesce(p_score, 0) < t.min_score and v_lvl < 3 then
    raise exception 'Score social insuffisant : % SC minimum', t.min_score;
  end if;
  if t.places is not null then
    select count(*) into v_used from public.member_cards
     where tier = p_tier and status = 'active' and expires_at >= current_date;
    if v_used >= t.places then raise exception 'Plus de place disponible en %', t.label; end if;
  end if;

  insert into public.member_cards (number, holder_name, phone, tier, social_score, expires_at, note, employee_id)
  values (
    'ORB-' || upper(left(p_tier, 1)) || '-' || lpad(nextval('public.member_card_seq')::text, 4, '0'),
    trim(p_holder), nullif(trim(p_phone), ''), p_tier, coalesce(p_score, 0),
    (current_date + interval '1 month')::date, nullif(trim(p_note), ''), p_employee
  ) returning id into v_id;

  perform public._charge_member_month(p_employee, v_id, p_payment);
  return v_id;
end;
$$;

-- Renouvellement d'un mois
create or replace function public.renew_member_card(p_employee uuid, p_id uuid, p_payment text default 'especes')
returns uuid
language plpgsql set search_path = public
as $$
begin
  if public.employee_level(p_employee) < 1 then raise exception 'Accès refusé'; end if;
  if p_payment not in ('especes','banque') then raise exception 'Moyen de paiement invalide'; end if;
  update public.member_cards
     set expires_at = (greatest(expires_at, current_date) + interval '1 month')::date,
         status     = 'active'
   where id = p_id;
  if not found then raise exception 'Carte introuvable'; end if;
  return public._charge_member_month(p_employee, p_id, p_payment);
end;
$$;

-- Annulation d'une vente (manager +)
create or replace function public.void_sale(p_employee uuid, p_id uuid, p_reason text default null)
returns void
language plpgsql set search_path = public
as $$
begin
  if public.employee_level(p_employee) < 2 then raise exception 'Réservé aux managers'; end if;
  update public.sales
     set voided = true, voided_by = p_employee, void_reason = nullif(trim(p_reason), '')
   where id = p_id and not voided;
  update public.reservations set sale_id = null where sale_id = p_id;
end;
$$;

-- =============================================================
-- VERROUILLAGE : RLS activée sans aucune policy.
-- La clé publique (anon / authenticated) ne voit rien.
-- Seul le serveur de l'app, avec la clé secrète (service_role), accède aux données.
-- =============================================================
alter table public.grades          enable row level security;
alter table public.profiles        enable row level security;
alter table public.products        enable row level security;
alter table public.member_tiers    enable row level security;
alter table public.member_cards    enable row level security;
alter table public.partners        enable row level security;
alter table public.reservations    enable row level security;
alter table public.sales           enable row level security;
alter table public.sale_items      enable row level security;
alter table public.charges         enable row level security;
alter table public.salary_payments enable row level security;

revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;

grant usage on schema public to service_role;
grant all on all tables    in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant all on all functions in schema public to service_role;
