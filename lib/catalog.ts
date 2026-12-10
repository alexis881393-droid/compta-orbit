import type { Category, ChargeCategory, ResaStatus, SaleSource, TierKey } from "./types";

export const CATEGORIES: { key: Category; label: string }[] = [
  { key: "cocktail", label: "Cocktails" },
  { key: "sans_alcool", label: "Sans alcool" },
  { key: "champagne", label: "Champagne" },
  { key: "a_partager", label: "À partager" },
  { key: "dessert", label: "Desserts" },
  { key: "collab", label: "Collab Cerberus" },
  { key: "vip", label: "Espaces VIP" },
  { key: "salle", label: "Salles privées" },
  { key: "privatisation", label: "Privatisation" },
];

export const categoryLabel = (k: string | null | undefined) =>
  k === "carte_membre" ? "Carte membre" : CATEGORIES.find((c) => c.key === k)?.label ?? "—";

/** Catégories réservables depuis la page Réservations. */
export const RESERVABLE: Category[] = ["vip", "salle", "privatisation"];

/** Parcours : demande → acceptée → facturée → en cours → clôturée. */
export const RESA_STATUS: Record<ResaStatus, { label: string; tone: "gold" | "crimson" | "jade" | "ash" }> = {
  en_attente: { label: "Demande de réservation", tone: "crimson" },
  confirmee: { label: "Demande acceptée", tone: "gold" },
  facturee: { label: "Facturée", tone: "jade" },
  arrivee: { label: "En cours", tone: "jade" },
  terminee: { label: "Clôturée", tone: "ash" },
  annulee: { label: "Annulée", tone: "crimson" },
};

export const CARD_REQUEST_STATUS = {
  demande: { label: "Demande reçue", tone: "crimson" },
  acceptee: { label: "Acceptée · en attente du règlement", tone: "gold" },
  refusee: { label: "Refusée", tone: "ash" },
  activee: { label: "Activée", tone: "jade" },
} as const;

export const SOURCES: Record<SaleSource, string> = {
  caisse: "Caisse",
  reservation: "Réservation",
  carte: "Carte membre",
};

export const PAYMENTS = { especes: "Espèces", banque: "Banque" } as const;

export const CHARGE_CATEGORIES: { key: ChargeCategory; label: string }[] = [
  { key: "stock_bar", label: "Stock bar" },
  { key: "stock_cuisine", label: "Stock cuisine" },
  { key: "loyer", label: "Loyer" },
  { key: "energie", label: "Énergie" },
  { key: "entretien", label: "Entretien" },
  { key: "securite", label: "Sécurité" },
  { key: "marketing", label: "Marketing & events" },
  { key: "partenaire", label: "Partenaire" },
  { key: "autre", label: "Autre" },
];

export const chargeLabel = (k: string) => CHARGE_CATEGORIES.find((c) => c.key === k)?.label ?? k;

export const TIER_ORDER: TierKey[] = ["silver", "gold", "black"];

export const LEVELS: Record<number, string> = { 1: "Employé", 2: "Manager", 3: "Direction" };
