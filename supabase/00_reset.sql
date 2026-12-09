-- =============================================================
-- L'ORBIT · Compta — REMISE À ZÉRO
-- À exécuter UNIQUEMENT si une ancienne version du schéma a déjà été lancée.
-- ATTENTION : supprime toutes les données de l'app (ventes, cartes, employés…).
-- Ensuite : 01_schema.sql puis 02_seed.sql.
-- =============================================================

drop trigger if exists on_auth_user_created on auth.users;
drop function if exists public.handle_new_user() cascade;
drop function if exists public.my_level() cascade;
drop function if exists public.employee_level(uuid) cascade;

drop table if exists public.salary_payments cascade;
drop table if exists public.charges         cascade;
drop table if exists public.sale_items      cascade;
drop table if exists public.sales           cascade;
drop table if exists public.reservations    cascade;
drop table if exists public.partners        cascade;
drop table if exists public.member_cards    cascade;
drop table if exists public.member_tiers    cascade;
drop table if exists public.products        cascade;
drop table if exists public.profiles        cascade;
drop table if exists public.grades          cascade;
drop sequence if exists public.member_card_seq;

drop function if exists public.create_sale cascade;
drop function if exists public.settle_reservation cascade;
drop function if exists public._charge_member_month cascade;
drop function if exists public.create_member_card cascade;
drop function if exists public.renew_member_card cascade;
drop function if exists public.void_sale cascade;
