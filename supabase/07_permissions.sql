-- Droits par grade : chaque grade a une liste de droits cochés dans Réglages › Grades.
-- Le grade Admin a toujours tous les droits.
-- À exécuter une fois dans Supabase › SQL Editor (peut être relancé sans risque).

alter table public.grades add column if not exists permissions text[] not null default '{}';

-- Les droits sont vérifiés par l'application avant chaque action.
-- Côté base, il suffit qu'un compte soit actif et ait un grade.
create or replace function public.employee_level(p_employee uuid)
returns int
language sql stable set search_path = public
as $$
  select case when exists (
    select 1 from public.profiles p
    where p.id = p_employee and p.active and p.grade_id is not null
  ) then 3 else 0 end;
$$;
