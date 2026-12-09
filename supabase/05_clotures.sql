-- Clôtures hebdomadaires de la comptabilité : chaque clôture fige le bilan
-- de la période (depuis la clôture précédente) et remet la période en cours à zéro.
-- À exécuter dans Supabase › SQL Editor (peut être relancé sans risque).
create table if not exists public.compta_closings (
  id           uuid primary key default gen_random_uuid(),
  period_start timestamptz not null,
  period_end   timestamptz not null,
  sales_count  integer not null default 0,
  revenue      numeric(14,2) not null default 0,
  charges      numeric(14,2) not null default 0,
  salaries     numeric(14,2) not null default 0,
  primes       numeric(14,2) not null default 0,
  result       numeric(14,2) not null default 0,
  after_primes numeric(14,2) not null default 0,
  holding      numeric(14,2) not null default 0,
  net          numeric(14,2) not null default 0,
  payroll      jsonb not null default '[]'::jsonb,
  closed_by    uuid references public.profiles(id) on delete set null,
  closed_at    timestamptz not null default now()
);
create index if not exists compta_closings_end_idx on public.compta_closings (period_end desc);

alter table public.compta_closings enable row level security;
revoke all on public.compta_closings from anon, authenticated;
grant all on public.compta_closings to service_role;

-- Les versements de salaire sont rattachés à une semaine clôturée.
alter table public.salary_payments
  add column if not exists closing_id uuid references public.compta_closings(id) on delete set null;
create index if not exists salary_closing_idx on public.salary_payments (closing_id);
