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

## Mise en place

1. **Supabase** : créer un projet, puis dans *SQL Editor* exécuter `supabase/01_schema.sql`, puis `supabase/02_seed.sql`.
2. **Auth** : *Authentication › Sign In / Providers* : désactiver « Allow new users to sign up ».
   Garder le provider Email activé et désactiver « Confirm email ».
3. **Premier compte (Direction)** : *Authentication › Users › Add user › Create new user*,
   email `direction@orbit.local` (identifiant `direction`), cocher *Auto Confirm User*.
   Le tout premier compte reçoit automatiquement le grade Direction.
4. **Variables d'environnement** (voir `.env.example`) dans Vercel et dans `.env.local` en local.
5. Les autres employés se créent depuis la page **Équipe**.

## Développement local

```bash
npm install
cp .env.example .env.local   # puis remplir
npm run dev
```

## Images produits

Les photos sont dans `public/products/`. Remplacez un fichier en gardant le même nom pour changer une photo,
ou indiquez une autre URL dans Réglages › Carte & prix.
