/**
 * Droits d'accès détaillés, cochés par grade dans Réglages › Grades.
 * Chaque page a un droit « voir » (la page apparaît dans le menu et s'ouvre)
 * puis des droits d'action. Le grade Admin a toujours tous les droits.
 */
export type PermPage =
  | "caisse"
  | "reservations"
  | "cartes"
  | "ventes"
  | "calendrier"
  | "partenaires"
  | "charges"
  | "salaires"
  | "compta"
  | "equipe"
  | "reglages";

type PermDef = { key: string; label: string; page: PermPage; href?: string; hint?: string };

export const PERM_PAGES: { key: PermPage; label: string }[] = [
  { key: "caisse", label: "Caisse" },
  { key: "reservations", label: "Réservations" },
  { key: "cartes", label: "Cartes membres" },
  { key: "ventes", label: "Ventes" },
  { key: "calendrier", label: "Calendrier" },
  { key: "partenaires", label: "Partenaires" },
  { key: "charges", label: "Charges" },
  { key: "salaires", label: "Salaires" },
  { key: "compta", label: "Comptabilité" },
  { key: "equipe", label: "Équipe" },
  { key: "reglages", label: "Réglages" },
];

export const PERMISSIONS = [
  // Caisse
  { key: "caisse", label: "Ouvrir la caisse et encaisser", page: "caisse", href: "/caisse" },
  { key: "caisse_membre", label: "Appliquer une carte membre (remise)", page: "caisse" },
  { key: "caisse_partenaire", label: "Lier une vente à un partenaire", page: "caisse" },

  // Réservations
  { key: "reservations", label: "Voir le planning des réservations", page: "reservations", href: "/reservations" },
  { key: "reservations_creer", label: "Créer et modifier une réservation", page: "reservations" },
  { key: "reservations_statut", label: "Confirmer, annuler, marquer arrivé", page: "reservations" },
  { key: "reservations_encaisser", label: "Encaisser une réservation", page: "reservations" },
  { key: "reservations_supprimer", label: "Supprimer une réservation", page: "reservations" },

  // Cartes membres
  { key: "cartes", label: "Voir les cartes membres", page: "cartes", href: "/cartes" },
  { key: "cartes_creer", label: "Créer une carte (Silver, Gold)", page: "cartes" },
  { key: "cartes_renouveler", label: "Renouveler un abonnement", page: "cartes" },
  { key: "cartes_statut", label: "Suspendre ou réactiver une carte", page: "cartes" },
  { key: "cartes_direction", label: "Carte Black et dérogation au score minimum", page: "cartes" },

  // Ventes
  { key: "ventes", label: "Voir ses propres ventes", page: "ventes", href: "/ventes" },
  { key: "ventes_toutes", label: "Voir les ventes de toute l'équipe", page: "ventes" },
  { key: "ventes_annuler", label: "Annuler une vente", page: "ventes" },
  { key: "ventes_export", label: "Exporter en CSV", page: "ventes" },

  // Calendrier
  { key: "calendrier", label: "Voir le calendrier et indiquer sa présence", page: "calendrier", href: "/calendrier" },
  { key: "calendrier_presences", label: "Voir les présences de toute l'équipe", page: "calendrier" },
  { key: "calendrier_reservations", label: "Voir les réservations dans le calendrier", page: "calendrier" },
  { key: "calendrier_gerer", label: "Créer, modifier et supprimer les soirées", page: "calendrier" },

  // Partenaires
  { key: "partenaires", label: "Voir les avantages dont L'Orbit profite (lecture seule)", page: "partenaires", href: "/partenaires" },
  { key: "partenaires_clients", label: "Voir aussi les partenaires qui profitent de L'Orbit", page: "partenaires" },
  { key: "partenaires_gerer", label: "Ajouter et modifier tous les partenaires", page: "partenaires" },

  // Charges
  { key: "charges", label: "Voir le journal des charges", page: "charges", href: "/charges" },
  { key: "charges_ajouter", label: "Saisir une charge", page: "charges" },
  { key: "charges_supprimer", label: "Supprimer ses propres charges", page: "charges" },
  { key: "charges_toutes", label: "Supprimer les charges des autres", page: "charges" },

  // Salaires
  { key: "salaires", label: "Voir les fiches de paie", page: "salaires", href: "/salaires" },
  { key: "salaires_verser", label: "Verser un salaire ou supprimer un versement", page: "salaires" },

  // Comptabilité
  { key: "compta", label: "Voir la comptabilité et les archives", page: "compta", href: "/compta" },
  { key: "compta_cloturer", label: "Clôturer la semaine", page: "compta" },

  // Équipe
  { key: "equipe", label: "Voir l'équipe", page: "equipe", href: "/equipe" },
  { key: "equipe_creer", label: "Créer un compte employé", page: "equipe" },
  { key: "equipe_modifier", label: "Modifier un employé (nom, grade, score)", page: "equipe" },
  { key: "equipe_mdp", label: "Changer le mot de passe d'un employé", page: "equipe" },
  { key: "equipe_acces", label: "Activer les comptes créés par les employés et couper ou rétablir les accès", page: "equipe" },

  // Réglages
  { key: "reglages", label: "Ouvrir les réglages", page: "reglages", href: "/reglages" },
  { key: "reglages_carte", label: "Modifier la carte et les prix", page: "reglages" },
  { key: "reglages_grades", label: "Gérer les grades et leurs droits", page: "reglages" },
  { key: "reglages_cartes", label: "Modifier les conditions des cartes membres", page: "reglages" },
] as const satisfies readonly PermDef[];

export type Perm = (typeof PERMISSIONS)[number]["key"];

/** Droits cochés par défaut pour un nouveau grade. */
export const DEFAULT_PERMS: Perm[] = [
  "caisse",
  "caisse_membre",
  "caisse_partenaire",
  "reservations",
  "reservations_creer",
  "cartes",
  "ventes",
  "calendrier",
];

type Who = { isAdmin: boolean; perms: readonly string[] } | null | undefined;

export function can(me: Who, perm: Perm): boolean {
  return !!me && (me.isAdmin || me.perms.includes(perm));
}

/** Première page accessible, pour les redirections (null si aucune). */
export function homePath(me: Who): string | null {
  for (const p of PERMISSIONS as readonly PermDef[]) if (p.href && can(me, p.key as Perm)) return p.href;
  return null;
}

/** Nombre de pages ouvertes par une liste de droits. */
export function pageCount(perms: readonly string[] | undefined): number {
  return (PERMISSIONS as readonly PermDef[]).filter((p) => p.href && (perms ?? []).includes(p.key)).length;
}
