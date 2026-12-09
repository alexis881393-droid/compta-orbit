-- =============================================================
-- L'ORBIT · Compta — Calendrier des soirées
-- À exécuter dans Supabase > SQL Editor, après 01_schema.sql et 02_seed.sql.
-- =============================================================

-- Soirées / événements
create table if not exists public.events (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  description text,
  event_date  date not null,
  start_time  text,                       -- "22:00"
  image_path  text,                       -- chemin dans le bucket "flyers"
  created_by  uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists events_date_idx on public.events (event_date);

-- Présence des employés
create table if not exists public.event_attendance (
  event_id    uuid not null references public.events(id) on delete cascade,
  employee_id uuid not null references public.profiles(id) on delete cascade,
  status      text not null check (status in ('present','peut_etre','absent')),
  updated_at  timestamptz not null default now(),
  primary key (event_id, employee_id)
);

-- Verrouillage identique au reste : seul le serveur (service_role) accède
alter table public.events           enable row level security;
alter table public.event_attendance enable row level security;
revoke all on public.events, public.event_attendance from anon, authenticated;
grant all on public.events, public.event_attendance to service_role;

-- Bucket public pour les flyers (lecture publique des images, écriture par le serveur uniquement)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('flyers', 'flyers', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
