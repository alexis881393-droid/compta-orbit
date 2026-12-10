import type { EventKind } from "@/lib/types";

/** Règles de réservation de la tablette publique, partagées entre serveur et écran. */

export const EVENT_KIND: Record<EventKind, string> = {
  club: "Soirée boîte de nuit",
  rooftop: "Soirée rooftop",
  autre: "Autre événement",
};

export const normalizeKind = (k: unknown): EventKind => (k === "rooftop" || k === "autre" ? k : "club");

export type DayAllowed = {
  vip: boolean;
  salle: boolean;
  privatisation: boolean;
  rooftopFree: boolean;
  clubFree: boolean;
};

/** Ce qu'on peut réserver un jour donné, selon les soirées prévues. */
export function allowedCategories(events: { kind: EventKind }[]): DayAllowed {
  const club = events.some((e) => e.kind === "club");
  const rooftop = events.some((e) => e.kind === "rooftop");
  const rooftopFree = !club && !rooftop; // une soirée club ou rooftop occupe le rooftop
  const clubFree = !club; // seule une soirée club occupe le club
  return {
    vip: club, // espaces VIP : uniquement les soirs de soirée boîte de nuit
    salle: true, // salles à thème : tous les jours
    privatisation: rooftopFree || clubFree,
    rooftopFree,
    clubFree,
  };
}

/** Le produit est-il réservable ce jour-là ? (privatisation : Rooftop et Club jugés séparément) */
export function productAllowed(p: { category: string; name: string }, a: DayAllowed) {
  if (p.category === "vip") return a.vip;
  if (p.category === "salle") return a.salle;
  if (p.category === "privatisation") return /rooftop/i.test(p.name) ? a.rooftopFree : a.clubFree;
  return false;
}
