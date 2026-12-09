export type NavItem = { href: string; label: string; level: number; group: "service" | "gestion" | "direction" };

export const NAV: NavItem[] = [
  { href: "/caisse", label: "Caisse", level: 1, group: "service" },
  { href: "/reservations", label: "Réservations", level: 1, group: "service" },
  { href: "/cartes", label: "Cartes membres", level: 1, group: "service" },
  { href: "/ventes", label: "Ventes", level: 1, group: "service" },
  { href: "/calendrier", label: "Calendrier", level: 1, group: "gestion" },
  { href: "/partenaires", label: "Partenaires", level: 2, group: "gestion" },
  { href: "/charges", label: "Charges", level: 2, group: "gestion" },
  { href: "/salaires", label: "Salaires", level: 3, group: "direction" },
  { href: "/compta", label: "Comptabilité", level: 3, group: "direction" },
  { href: "/equipe", label: "Équipe", level: 3, group: "direction" },
  { href: "/reglages", label: "Réglages", level: 3, group: "direction" },
];
