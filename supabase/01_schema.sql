-- =============================================================
-- L'ORBIT · Compta — schéma Supabase
-- À exécuter en entier dans Supabase > SQL Editor (une seule fois),
-- puis exécuter 02_seed.sql.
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
  sort           int not null default 0,
  created_at     timestamptz not null default now()
);

-- -------------------------------------------------------------
-- PROFILS EMPLOYÉS (1 ligne par compte Supabase Auth)
-- -------------------------------------------------------------
create table if not exists public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  username   text not null unique,
  full_name  text not null,
  phone      text,
  grade_id   uuid references public.grades(id) on delete set null,
  active     boolean not null default true,
  hired_at   date not null default current_date,
  created_at timestamptz not null default now()
);

-- Niveau d'accès de l'utilisateur connecté (0 si inactif / inconnu)
create or replace function public.my_level()
returns int
language sql stable security definer set search_path = public
as $$
  select coalesce((
    select g.level from public.profiles p
    join public.grades g on g.id = p.grade_id
    where p.id = auth.uid() and p.active
  ), 0);
$$;

-- Création automatique du profil à la création d'un compte.
-- Le tout premier compte devient Direction (bootstrap).
-- Le grade n'est lu que dans app_metadata (non modifiable par l'utilisateur).
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_grade    uuid;
  v_username text;
begin
  v_username := lower(coalesce(nullif(new.raw_user_meta_data->>'username', ''), split_part(new.email, '@', 1)));

  if not exists (select 1 from public.profiles) then
    select id into v_grade from public.grades order by level desc, sort desc limit 1;
  else
    v_grade := nullif(new.raw_app_meta_data->>'grade_id', '')::uuid;
    if v_grade is null then
      select id into v_grade from public.grades order by level asc, sort asc limit 1;
    end if;
  end if;

  insert into public.profiles (id, username, full_name, phone, grade_id)
  values (
    new.id,
    v_username,
    coalesce(nullif(new.raw_user_meta_data->>'full_name', ''), v_username),
    nullif(new.raw_user_meta_data->>'phone', ''),
    v_grade
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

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
  employee_id  uuid references public.profiles(id) on delete set null default auth.uid(),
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
  employee_id   uuid references public.profiles(id) on delete set null default auth.uid(),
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
  employee_id    uuid references public.profiles(id) on delete set null default auth.uid(),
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
  paid_by      uuid references public.profiles(id) on delete set null default auth.uid(),
  note         text
);
create index if not exists salary_paid_idx on public.salary_payments (paid_at desc);

-- =============================================================
-- FONCTIONS MÉTIER (sécurisées : prix recalculés côté serveur)
-- =============================================================

-- Encaissement caisse
create or replace function public.create_sale(
  p_items      jsonb,
  p_payment    text default 'especes',
  p_member_id  uuid default null,
  p_partner_id uuid default null,
  p_customer   text default null,
  p_note       text default null
) returns uuid
language plpgsql security definer set search_path = public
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
  if public.my_level() < 1 then raise exception 'Accès refusé'; end if;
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
  values (auth.uid(), 'caisse', p_payment, p_member_id, p_partner_id,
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
create or replace function public.settle_reservation(p_id uuid, p_payment text default 'especes')
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  r      public.reservations%rowtype;
  v_sale uuid;
begin
  if public.my_level() < 1 then raise exception 'Accès refusé'; end if;
  if p_payment not in ('especes','banque') then raise exception 'Moyen de paiement invalide'; end if;

  select * into r from public.reservations where id = p_id for update;
  if not found then raise exception 'Réservation introuvable'; end if;
  if r.sale_id is not null then raise exception 'Réservation déjà encaissée'; end if;
  if r.status = 'annulee' then raise exception 'Réservation annulée'; end if;
  if r.price <= 0 then raise exception 'Indiquez un prix avant d''encaisser'; end if;

  insert into public.sales (employee_id, source, payment_method, reservation_id, customer_name, subtotal, discount, total)
  values (auth.uid(), 'reservation', p_payment, r.id, r.customer_name, r.price, 0, r.price)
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
create or replace function public._charge_member_month(p_card uuid, p_payment text)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  c      public.member_cards%rowtype;
  t      public.member_tiers%rowtype;
  v_sale uuid;
begin
  select * into c from public.member_cards where id = p_card;
  select * into t from public.member_tiers where tier = c.tier;

  insert into public.sales (employee_id, source, payment_method, member_id, customer_name, subtotal, discount, total)
  values (auth.uid(), 'carte', p_payment, c.id, c.holder_name, t.price, 0, t.price)
  returning id into v_sale;

  insert into public.sale_items (sale_id, name, category, pricing, unit_price, qty, line_total)
  values (v_sale, 'Carte ' || t.label || ' · 1 mois', 'carte_membre', 'unit', t.price, 1, t.price);
  return v_sale;
end;
$$;
revoke all on function public._charge_member_month(uuid, text) from public, anon, authenticated;

-- Création d'une carte de membre + 1er mois encaissé
create or replace function public.create_member_card(
  p_holder  text,
  p_phone   text,
  p_tier    text,
  p_score   int,
  p_payment text default 'especes',
  p_note    text default null
) returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  t      public.member_tiers%rowtype;
  v_lvl  int := public.my_level();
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

  insert into public.member_cards (number, holder_name, phone, tier, social_score, expires_at, note)
  values (
    'ORB-' || upper(left(p_tier, 1)) || '-' || lpad(nextval('public.member_card_seq')::text, 4, '0'),
    trim(p_holder), nullif(trim(p_phone), ''), p_tier, coalesce(p_score, 0),
    (current_date + interval '1 month')::date, nullif(trim(p_note), '')
  ) returning id into v_id;

  perform public._charge_member_month(v_id, p_payment);
  return v_id;
end;
$$;

-- Renouvellement d'un mois
create or replace function public.renew_member_card(p_id uuid, p_payment text default 'especes')
returns uuid
language plpgsql security definer set search_path = public
as $$
begin
  if public.my_level() < 1 then raise exception 'Accès refusé'; end if;
  if p_payment not in ('especes','banque') then raise exception 'Moyen de paiement invalide'; end if;
  update public.member_cards
     set expires_at = (greatest(expires_at, current_date) + interval '1 month')::date,
         status     = 'active'
   where id = p_id;
  if not found then raise exception 'Carte introuvable'; end if;
  return public._charge_member_month(p_id, p_payment);
end;
$$;

-- Annulation d'une vente (manager +)
create or replace function public.void_sale(p_id uuid, p_reason text default null)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if public.my_level() < 2 then raise exception 'Réservé aux managers'; end if;
  update public.sales
     set voided = true, voided_by = auth.uid(), void_reason = nullif(trim(p_reason), '')
   where id = p_id and not voided;
  update public.reservations set sale_id = null where sale_id = p_id;
end;
$$;

grant execute on function public.my_level()                                         to authenticated;
grant execute on function public.create_sale(jsonb, text, uuid, uuid, text, text)    to authenticated;
grant execute on function public.settle_reservation(uuid, text)                      to authenticated;
grant execute on function public.create_member_card(text, text, text, int, text, text) to authenticated;
grant execute on function public.renew_member_card(uuid, text)                       to authenticated;
grant execute on function public.void_sale(uuid, text)                               to authenticated;

-- =============================================================
-- ROW LEVEL SECURITY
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

-- Lecture pour tout employé actif
create policy "grades_read"   on public.grades       for select to authenticated using (public.my_level() >= 1);
create policy "profiles_read" on public.profiles     for select to authenticated using (public.my_level() >= 1 or id = auth.uid());
create policy "products_read" on public.products     for select to authenticated using (public.my_level() >= 1);
create policy "tiers_read"    on public.member_tiers for select to authenticated using (public.my_level() >= 1);
create policy "partners_read" on public.partners     for select to authenticated using (public.my_level() >= 1);

-- Direction : réglages & équipe
create policy "grades_write"   on public.grades       for all to authenticated using (public.my_level() >= 3) with check (public.my_level() >= 3);
create policy "profiles_write" on public.profiles     for update to authenticated using (public.my_level() >= 3) with check (public.my_level() >= 3);
create policy "products_write" on public.products     for all to authenticated using (public.my_level() >= 3) with check (public.my_level() >= 3);
create policy "tiers_write"    on public.member_tiers for all to authenticated using (public.my_level() >= 3) with check (public.my_level() >= 3);

-- Managers : partenaires
create policy "partners_write" on public.partners for all to authenticated using (public.my_level() >= 2) with check (public.my_level() >= 2);

-- Cartes membres : lecture + mise à jour (statut, score) pour l'équipe ; création via RPC
create policy "cards_read"   on public.member_cards for select to authenticated using (public.my_level() >= 1);
create policy "cards_update" on public.member_cards for update to authenticated using (public.my_level() >= 1) with check (public.my_level() >= 1);
create policy "cards_delete" on public.member_cards for delete to authenticated using (public.my_level() >= 3);

-- Réservations : toute l'équipe
create policy "resa_read"   on public.reservations for select to authenticated using (public.my_level() >= 1);
create policy "resa_insert" on public.reservations for insert to authenticated with check (public.my_level() >= 1);
create policy "resa_update" on public.reservations for update to authenticated using (public.my_level() >= 1) with check (public.my_level() >= 1);
create policy "resa_delete" on public.reservations for delete to authenticated using (public.my_level() >= 2);

-- Ventes : chacun voit les siennes, managers voient tout. Écriture via RPC uniquement.
create policy "sales_read" on public.sales for select to authenticated
  using (public.my_level() >= 2 or (public.my_level() >= 1 and employee_id = auth.uid()));
create policy "sale_items_read" on public.sale_items for select to authenticated
  using (exists (select 1 from public.sales s where s.id = sale_id));

-- Charges : managers
create policy "charges_read"   on public.charges for select to authenticated using (public.my_level() >= 2);
create policy "charges_insert" on public.charges for insert to authenticated with check (public.my_level() >= 2);
create policy "charges_update" on public.charges for update to authenticated using (public.my_level() >= 3) with check (public.my_level() >= 3);
create policy "charges_delete" on public.charges for delete to authenticated
  using (public.my_level() >= 3 or (public.my_level() >= 2 and employee_id = auth.uid()));

-- Salaires : direction (chaque employé voit ses propres versements)
create policy "salary_read"  on public.salary_payments for select to authenticated
  using (public.my_level() >= 3 or employee_id = auth.uid());
create policy "salary_write" on public.salary_payments for all to authenticated
  using (public.my_level() >= 3) with check (public.my_level() >= 3);

-- =============================================================
-- DROITS API (Data API) — la sécurité réelle est assurée par les RLS ci-dessus
-- =============================================================
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
revoke all on all tables in schema public from anon;
