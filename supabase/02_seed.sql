-- =============================================================
-- L'ORBIT · Compta — données de départ (carte, grades, cartes membre)
-- À exécuter APRÈS 01_schema.sql et AVANT de créer le premier compte.
-- =============================================================

insert into public.grades (name, level, commission_pct, base_salary, sort) values
  ('Stagiaire',     1, 10, 0, 10),
  ('Serveur',       1, 15, 0, 20),
  ('Barman',        1, 15, 0, 30),
  ('Hôtesse VIP',   1, 15, 0, 40),
  ('Chef de salle', 2, 20, 0, 50),
  ('Gérant',        3, 25, 0, 60),
  ('Direction',     3,  0, 0, 70)
on conflict (name) do nothing;

insert into public.products (name, category, description, price, pricing, min_qty, is_bar, badges, image_url, sort) values
  -- Cocktails
  ('Event Horizon', 'cocktail', 'Gin · liqueur de mûre · citron · poussière d''or',  550, 'unit', 1, true,  '{}', '/products/event-horizon.jpg', 10),
  ('Red Giant',     'cocktail', 'Vodka · framboise · grenade · champagne',            550, 'unit', 1, true,  '{}', '/products/red-giant.jpg',     20),
  ('Golden Orbit',  'cocktail', 'Whisky japonais · miel · citron · feuille d''or',    550, 'unit', 1, true,  '{}', '/products/golden-orbit.jpg',  30),
  -- Sans alcool
  ('Zero Gravity',  'sans_alcool', 'Litchi · rose · citron · tonic',      150, 'unit', 1, true, '{Sans alcool}', '/products/zero-gravity.jpg', 10),
  ('Nebula',        'sans_alcool', 'Myrtille · yuzu · menthe · soda',     400, 'unit', 1, true, '{Sans alcool}', '/products/nebula.jpg',       20),
  ('Tuga',          'sans_alcool', 'Orange · badiane · gingembre · tonic',400, 'unit', 1, true, '{Sans alcool}', '/products/tuga.jpg',         30),
  -- Champagne
  ('Champagne Orbit Réserve', 'champagne', 'Brut · la bouteille 75 cl', 3500, 'unit', 1, true, '{}', null, 10),
  -- À partager
  ('Starlight Blinis', 'a_partager', 'Blinis · saumon fumé · crème · caviar', 110, 'unit', 1, false, '{}', '/products/starlight-blinis.jpg', 10),
  ('Quantum Tartare',  'a_partager', 'Bœuf · jaune d''œuf · truffe noire',    250, 'unit', 1, false, '{}', '/products/quantum-tartare.jpg',  20),
  -- Desserts
  ('Eclipse',  'dessert', 'Sphère chocolat noir · fruits rouges · feuille d''or', 200, 'unit', 1, false, '{}', '/products/eclipse.jpg',  10),
  ('Stardust', 'dessert', 'Mousse coco · mangue · meringue',                      200, 'unit', 1, false, '{}', '/products/stardust.jpg', 20),
  -- Collab Cerberus
  ('Hellhound', 'collab', 'Wagyu laqué · chili noir · sésame noir · piment',                 250, 'unit', 1, false, '{Signature Cerberus,Kasher}', '/products/hellhound.jpg', 10),
  ('Cerberus',  'collab', 'Mezcal fumé · cerise noire · piment rouge · charbon actif',       550, 'unit', 1, true,  '{Signature Cerberus}',        '/products/cerberus.jpg',  20),
  -- Espaces VIP · Club
  ('Carré',             'vip', 'Bouteille incluse, jusqu''à 6 personnes',              5000, 'unit', 1, false, '{}', null, 10),
  ('Balcon Cinéma',     'vip', 'Sièges privés face à la piste : voir sans être vu',    3000, 'unit', 1, false, '{}', null, 20),
  ('Balcon Pole Dance', 'vip', 'Banquettes et show privé, le plus exclusif de L''Orbit', 6000, 'unit', 1, false, '{}', null, 30),
  -- Salles privées
  ('Salle à thème', 'salle', 'Hôpital, prison, love room… le décor change à votre demande', 40, 'minute', 15, false, '{}', null, 10),
  -- Privatisation
  ('Rooftop', 'privatisation', 'La passerelle et sa piscine, rien que pour vous', 0, 'devis', 1, false, '{}', null, 10),
  ('Club',    'privatisation', 'Le club entier pour votre événement',             0, 'devis', 1, false, '{}', null, 20);

insert into public.member_tiers (tier, label, price, min_score, bar_discount_pct, places, access, perks, sort) values
  ('silver', 'Silver', 10000,  5000, 10, null, 'Sur demande',
     '{"Entrée prioritaire","-10 % au bar","1 cocktail signature offert par soirée"}', 10),
  ('gold',   'Gold',   25000, 12000, 15, 25,   '25 places',
     '{"Entrée prioritaire","-15 % au bar","1 balcon cinéma offert / mois","Réservations VIP prioritaires","Accès aux salles privées"}', 20),
  ('black',  'Black',  60000, 30000, 25, 10,   'Sur invitation',
     '{"Entrée sans attente","-25 % au bar","1 carré + 2 h de salle privée / mois","Réservation garantie","Galas privés et hôtesse attitrée","Contact direct avec la Direction"}', 30)
on conflict (tier) do nothing;

insert into public.partners (name, kind, contact_name, discount_pct, commission_pct, notes) values
  ('Cerberus', 'Collab carte', null, 0, 0, 'Collab : Hellhound et Cerberus, signatures Cerberus à la carte.');
