/**
 * Semaines de la comptabilité : la semaine en cours (depuis la dernière clôture)
 * et chaque semaine clôturée. Tout le site raisonne avec ces semaines,
 * sauf les abonnements des cartes membres qui restent au mois.
 */
export type WeekRef = { id: string; start: string; end: string | null };

const short = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" });
const isOrigin = (iso: string) => new Date(iso).getTime() <= 0;

export function weekLabel(w: WeekRef): string {
  if (!w.end) return isOrigin(w.start) ? "Semaine en cours" : `Semaine en cours · depuis le ${short(w.start)}`;
  return isOrigin(w.start) ? `Jusqu'au ${short(w.end)}` : `${short(w.start)} → ${short(w.end)}`;
}

/** Bornes ISO pour filtrer sur created_at (début exclu, fin incluse). */
export function weekBounds(w: WeekRef): { gteIso: string; lteIso: string } {
  return {
    gteIso: new Date(new Date(w.start).getTime() + 1).toISOString(),
    lteIso: w.end ?? "9999-12-31T23:59:59.999Z",
  };
}
