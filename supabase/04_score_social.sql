-- Score social des employés (sert au calcul du salaire et de la prime).
-- À exécuter une fois dans Supabase › SQL Editor.
alter table public.profiles
  add column if not exists social_score integer not null default 0 check (social_score >= 0);
