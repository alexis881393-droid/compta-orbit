const nf = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });

export const num = (n: number | string | null | undefined) => nf.format(Number(n ?? 0));
export const money = (n: number | string | null | undefined) => `${num(n)} N$`;

export const dateFr = (d: string | Date) =>
  new Date(d).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
export const dateShort = (d: string | Date) =>
  new Date(d).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" });
export const timeFr = (d: string | Date) =>
  new Date(d).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
export const dateTimeFr = (d: string | Date) => `${dateFr(d)} · ${timeFr(d)}`;

/** Date locale -> "YYYY-MM-DD" */
export function toInputDate(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** "YYYY-MM-DD" (local) -> Date début de journée locale */
export function fromInputDate(s: string) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
export function endOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}
export function addDays(d: Date, n: number) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

export type PeriodKey = "jour" | "semaine" | "semaine_prec" | "mois" | "mois_prec" | "annee";

export const PERIODS: { key: PeriodKey; label: string }[] = [
  { key: "jour", label: "Aujourd'hui" },
  { key: "semaine", label: "Cette semaine" },
  { key: "semaine_prec", label: "Semaine dernière" },
  { key: "mois", label: "Ce mois" },
  { key: "mois_prec", label: "Mois dernier" },
  { key: "annee", label: "Cette année" },
];

/** Renvoie { from, to } en dates locales "YYYY-MM-DD" (bornes incluses). */
export function periodRange(key: PeriodKey, ref = new Date()) {
  const today = startOfDay(ref);
  const monday = addDays(today, -((today.getDay() + 6) % 7));
  switch (key) {
    case "jour":
      return { from: toInputDate(today), to: toInputDate(today) };
    case "semaine":
      return { from: toInputDate(monday), to: toInputDate(addDays(monday, 6)) };
    case "semaine_prec":
      return { from: toInputDate(addDays(monday, -7)), to: toInputDate(addDays(monday, -1)) };
    case "mois":
      return {
        from: toInputDate(new Date(today.getFullYear(), today.getMonth(), 1)),
        to: toInputDate(new Date(today.getFullYear(), today.getMonth() + 1, 0)),
      };
    case "mois_prec":
      return {
        from: toInputDate(new Date(today.getFullYear(), today.getMonth() - 1, 1)),
        to: toInputDate(new Date(today.getFullYear(), today.getMonth(), 0)),
      };
    case "annee":
      return {
        from: toInputDate(new Date(today.getFullYear(), 0, 1)),
        to: toInputDate(new Date(today.getFullYear(), 11, 31)),
      };
  }
}

/** Bornes ISO (UTC) d'un intervalle de dates locales inclusives. */
export function isoRange(from: string, to: string) {
  return {
    gte: startOfDay(fromInputDate(from)).toISOString(),
    lte: endOfDay(fromInputDate(to)).toISOString(),
  };
}

export function errMsg(e: unknown) {
  if (!e) return "Erreur inconnue";
  if (typeof e === "string") return e;
  if (typeof e === "object" && "message" in e) return String((e as { message: unknown }).message);
  return "Erreur inconnue";
}
