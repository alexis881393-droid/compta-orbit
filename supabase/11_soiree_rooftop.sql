-- 11 — Type de soirée « rooftop » (en plus de « club » et « autre »). Réexécutable.
alter table public.events drop constraint if exists events_kind_check;
alter table public.events add constraint events_kind_check check (kind in ('club', 'rooftop', 'autre'));
