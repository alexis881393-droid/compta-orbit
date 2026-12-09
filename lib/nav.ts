import type { Perm } from "@/lib/permissions";

export type NavItem = { href: string; label: string; perm: Perm; group: "service" | "gestion" | "direction" };

export const NAV: NavItem[] = [
  { href: "/caisse", label: "Caisse", perm: "caisse", group: "service" },
  { href: "/reservations", label: "Réservations", perm: "reservations", group: "service" },
  { href: "/cartes", label: "Cartes membres", perm: "cartes", group: "service" },
  { href: "/ventes", label: "Ventes", perm: "ventes", group: "service" },
  { href: "/calendrier", label: "Calendrier", perm: "calendrier", group: "gestion" },
  { href: "/partenaires", label: "Partenaires", perm: "partenaires", group: "gestion" },
  { href: "/charges", label: "Charges", perm: "charges", group: "gestion" },
  { href: "/salaires", label: "Salaires", perm: "salaires", group: "direction" },
  { href: "/compta", label: "Comptabilité", perm: "compta", group: "direction" },
  { href: "/equipe", label: "Équipe", perm: "equipe", group: "direction" },
  { href: "/reglages", label: "Réglages", perm: "reglages", group: "direction" },
];
