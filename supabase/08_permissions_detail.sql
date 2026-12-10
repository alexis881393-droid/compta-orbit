-- 08 — Droits détaillés par page
-- Les droits d'action (créer, encaisser, clôturer…) sont désormais séparés de l'accès à la page.
-- Ce script donne aux grades existants les actions qu'ils avaient implicitement avec l'accès à la page,
-- pour que rien ne change tant que la patronne ne décoche pas. Réexécutable sans risque.

with implied(page, extra) as (
  values
    ('caisse',       array['caisse_membre', 'caisse_partenaire']),
    ('reservations', array['reservations_creer', 'reservations_statut', 'reservations_encaisser']),
    ('cartes',       array['cartes_creer', 'cartes_renouveler', 'cartes_statut']),
    ('ventes',       array['ventes_export']),
    ('calendrier',   array['calendrier_presences', 'calendrier_reservations']),
    ('partenaires',  array['partenaires_gerer']),
    ('charges',      array['charges_ajouter', 'charges_supprimer']),
    ('salaires',     array['salaires_verser']),
    ('compta',       array['compta_cloturer']),
    ('equipe',       array['equipe_creer', 'equipe_modifier', 'equipe_mdp']),
    ('reglages',     array['reglages_carte', 'reglages_grades', 'reglages_cartes'])
)
update public.grades g
set permissions = array(
  select distinct p
  from unnest(
    g.permissions || coalesce((
      select array_agg(e)
      from implied i, unnest(i.extra) e
      where i.page = any (g.permissions)
    ), '{}')
  ) p
  order by p
)
where not g.is_admin;
