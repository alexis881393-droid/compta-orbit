-- =============================================================
-- 12 — Nouvelle carte : boissons, à partager, dessert, collab Cerberus.
-- Réexécutable. Attention : remet les prix et descriptions de la carte officielle.
-- Ne garde que les 8 produits de la carte. Les espaces VIP, les salles et les
-- privatisations (page Réservations) ne changent pas.
-- L'historique des ventes est conservé (nom et prix y sont copiés).
-- =============================================================
begin;

-- Tout produit absent de la nouvelle carte est supprimé (hors réservations)
delete from public.products
where category not in ('vip', 'salle', 'privatisation')
  and name not in ('Neon Drift', 'Viral Flow', 'Tuga', 'Shadow Bite', 'Data Crunch',
                   'Stardust', 'Hellhound', 'Cerberus');

-- Produits de la nouvelle carte : mis à jour s'ils existent, créés sinon
create temp table carte on commit drop as
select * from (values
  -- Cocktails
  ('Neon Drift', 'cocktail', 'Vodka · curaçao bleu · myrtille · citron', 550, 'unit', 1, true, '{}', '/products/neon-drift.jpg', 10),
  -- Sans alcool
  ('Viral Flow', 'sans_alcool', 'Fruit de la passion · citron vert · soda · menthe', 150, 'unit', 1, true, '{Sans alcool}', '/products/viral-flow.jpg', 10),
  ('Tuga', 'sans_alcool', 'Orange · badiane · gingembre · tonic', 400, 'unit', 1, true, '{Sans alcool}', '/products/tuga.jpg', 20),
  -- À partager
  ('Shadow Bite', 'a_partager', 'Figues rôties · jambon fumé · noix · glaçage balsamique', 250, 'unit', 1, false, '{}', '/products/shadow-bite.jpg', 10),
  ('Data Crunch', 'a_partager', 'Concombre · tartare de betterave · tomates cerises · pousses', 110, 'unit', 1, false, '{}', '/products/data-crunch.jpg', 20),
  -- Desserts
  ('Stardust', 'dessert', 'Mousse coco · mangue · meringue', 200, 'unit', 1, false, '{}', '/products/stardust-tarte.jpg', 10),
  -- Collab Cerberus
  ('Hellhound', 'collab', 'Wagyu laqué · chili noir · sésame noir · piment', 250, 'unit', 1, false, '{Signature,Kasher}', '/products/hellhound.jpg', 10),
  ('Cerberus', 'collab', 'Mezcal fumé · cerise noire · piment rouge · charbon actif', 550, 'unit', 1, true, '{Signature}', '/products/cerberus.jpg', 20)
) as v (name, category, description, price, pricing, min_qty, is_bar, badges, image_url, sort);

update public.products p
set category = c.category, description = c.description, price = c.price, pricing = c.pricing, min_qty = c.min_qty,
    is_bar = c.is_bar, badges = c.badges::text[], image_url = c.image_url, sort = c.sort, active = true
from carte c
where p.name = c.name;

insert into public.products (name, category, description, price, pricing, min_qty, is_bar, badges, image_url, sort)
select c.name, c.category, c.description, c.price, c.pricing, c.min_qty, c.is_bar, c.badges::text[], c.image_url, c.sort
from carte c
where not exists (select 1 from public.products p where p.name = c.name);

commit;
