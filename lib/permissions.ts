/**
 * Droits d'accès, cochés par grade dans Réglages › Grades.
 * Le grade Admin a toujours tous les droits.
 */
export type PermGroup = "pages" | "actions";

export const PERMISSIONS = [
  // Pages (une case = la page apparaît dans le menu et s'ouvre)
  { key: "caisse", label: "Caisse", group: "pages", href: "/caisse" },
  { key: "reservations", label: "Réservations", group: "pages", href: "/reservations" },
  { key: "cartes", label: "Cartes membres", group: "pages", href: "/cartes" },
  { key: "ventes", label: "Ventes", group: "pages", href: "/ventes" },
  { key: "calendrier", label: "Calendrier", group: "pages", href: "/calendrier" },
  { key: "partenaires", label: "Partenaires", group: "pages", href: "/partenaires" },
  { key: "charges", label: "Charges", group: "pages", href: "/charges" },
  { key: "salaires", label: "Salaires", group: "pages", href: "/salaires" },
  { key: "compta", label: "Comptabilité", group: "pages", href: "/compta" },
  { key: "equipe", label: "Équipe", group: "pages", href: "/equipe" },
  { key: "reglages", label: "Réglages", group: "pages", href: "/reglages" },
  // Actions sensibles à l'intérieur des pages
  { key: "ventes_toutes", label: "Voir les ventes de toute l'équipe", group: "actions" },
  { key: "ventes_annuler", label: "Annuler une vente", group: "actions" },
  { key: "reservations_supprimer", label: "Supprimer une réservation", group: "actions" },
  { key: "cartes_direction", label: "Carte Black et dérogation au score minimum", group: "actions" },
  { key: "calendrier_gerer", label: "Créer et modifier les soirées", group: "actions" },
  { key: "charges_toutes", label: "Supprimer les charges des autres", group: "actions" },
] as const satisfies readonly { key: string; label: string; group: PermGroup; href?: string }[];

export type Perm = (typeof PERMISSIONS)[number]["key"];

/** Droits cochés par défaut pour un nouveau grade. */
export const DEFAULT_PERMS: Perm[] = ["caisse", "reservations", "cartes", "ventes", "calendrier"];

type Who = { isAdmin: boolean; perms: readonly string[] } | null | undefined;

export function can(me: Who, perm: Perm): boolean {
  return !!me && (me.isAdmin || me.perms.includes(perm));
}

/** Première page accessible, pour les redirections (null si aucune). */
export function homePath(me: Who): string | null {
  const page = PERMISSIONS.find((p) => "href" in p && can(me, p.key));
  return page && "href" in page ? page.href : null;
}
