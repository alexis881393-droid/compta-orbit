-- Grade Admin et suppression des grades d'origine.
-- À exécuter une fois dans Supabase › SQL Editor.
--
-- 1. Ajoute le drapeau "admin" aux grades et crée le grade Admin (unique).
-- 2. Passe les comptes qui avaient un grade de niveau Direction en Admin
--    (votre compte garde donc tous ses accès).
-- 3. Supprime tous les autres grades : les employés concernés n'ont plus
--    de grade (donc plus d'accès) jusqu'à ce qu'on leur en attribue un nouveau.

alter table public.grades add column if not exists is_admin boolean not null default false;
create unique index if not exists grades_single_admin on public.grades (is_admin) where is_admin;

insert into public.grades (name, level, is_admin, sort)
select 'Admin', 3, true, 0
where not exists (select 1 from public.grades where is_admin);

update public.profiles
set grade_id = (select id from public.grades where is_admin)
where grade_id in (select id from public.grades where level = 3 and not is_admin);

delete from public.grades where not is_admin;
