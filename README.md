# L'Orbit · Compta

Caisse, réservations, cartes membres, partenaires, ventes, charges, salaires, comptabilité, équipe et réglages
pour L'Orbit (rooftop & club, New Santos).

Stack : Next.js 16 (App Router) · Supabase (Postgres, Auth, RLS) · Tailwind CSS 4 · déploiement Vercel.

## Accès par niveau

| Niveau | Pages |
| --- | --- |
| Employé | Caisse, Réservations, Cartes membres, Ventes (les siennes) |
| Manager | + toutes les ventes et annulations, Partenaires, Charges |
| Direction | + Salaires, Comptabilité, Équipe, Réglages |

Le niveau vient du **grade** de l'employé (Réglages › Grades).

## Comptes

Pas de comptes Supabase : chaque employé est une ligne de la table `profiles`
(nom RP, pseudo, mot de passe hashé, grade). La connexion est gérée par l'app (cookie signé).
Toutes les requêtes passent par le serveur avec la clé secrète Supabase ; la base est fermée à la clé publique.

## Mise en place

1. **Supabase** : créer un projet, puis dans *SQL Editor* exécuter `supabase/01_schema.sql`, puis `supabase/02_seed.sql`, puis `supabase/03_calendrier.sql`, puis `supabase/04_score_social.sql`, puis `supabase/05_clotures.sql`, puis `supabase/06_admin.sql`, puis `supabase/07_permissions.sql`, puis `supabase/08_permissions_detail.sql`, puis `supabase/09_partenaires.sql`, puis `supabase/10_tablette.sql`, puis `supabase/11_soiree_rooftop.sql`, puis `supabase/12_nouvelle_carte.sql`.
   Si une ancienne version du schéma a déjà été lancée, exécuter d'abord `supabase/00_reset.sql` (efface les données de l'app).
2. **Variables d'environnement** (voir `.env.example`) dans Vercel et dans `.env.local` en local :
   `NEXT_PUBLIC_SUPABASE_URL` et `SUPABASE_SECRET_KEY`.
3. **Premier compte** : ouvrir le site, il redirige vers `/setup` tant qu'aucun compte n'existe.
   Saisir nom RP, pseudo et mot de passe : ce compte devient Direction.
4. Les autres employés se créent depuis la page **Équipe** (nom RP + pseudo + mot de passe libre).

## Développement local

```bash
npm install
cp .env.example .env.local   # puis remplir
npm run dev
```

## Images produits

Les photos sont dans `public/products/`. Remplacez un fichier en gardant le même nom pour changer une photo,
ou indiquez une autre URL dans Réglages › Carte & prix.
