/**
 * Règles de paie de L'Orbit, selon le score social (SC) de l'employé.
 *
 * - Salaire : fourchette par palier, versée chaque semaine. Le montant exact
 *   suit la position du SC dans le palier (bas du palier = minimum, haut = maximum).
 * - Prime : % du chiffre d'affaires réalisé par l'employé sur la période.
 */
export type Bracket = {
  /** SC minimum du palier (inclus). */
  from: number;
  /** SC où le palier atteint son salaire maximum. */
  to: number;
  label: string;
  salaryMin: number;
  salaryMax: number;
  primePct: number;
};

export const BRACKETS: Bracket[] = [
  { from: 0, to: 5000, label: "Moins de 5 000 SC", salaryMin: 5000, salaryMax: 10000, primePct: 5 },
  { from: 5000, to: 8000, label: "5 000 à 8 000 SC", salaryMin: 10000, salaryMax: 15000, primePct: 7.5 },
  { from: 8001, to: 12000, label: "8 001 à 12 000 SC", salaryMin: 15000, salaryMax: 20000, primePct: 10 },
  { from: 12001, to: 18000, label: "12 001 à 18 000 SC", salaryMin: 20000, salaryMax: 25000, primePct: 15 },
  { from: 18001, to: 20000, label: "18 001 à 20 000 SC", salaryMin: 25000, salaryMax: 30000, primePct: 20 },
  { from: 20001, to: 25000, label: "20 001 à 25 000 SC", salaryMin: 30000, salaryMax: 35000, primePct: 30 },
  // Dernier palier : sans plafond de SC ; le maximum est atteint à 30 000 SC.
  { from: 25000, to: 30000, label: "25 000 SC et plus", salaryMin: 35000, salaryMax: 40000, primePct: 35 },
];

export function bracketOf(sc: number): Bracket {
  const s = Math.max(0, Number(sc) || 0);
  let found = BRACKETS[0];
  for (const b of BRACKETS) if (s >= b.from) found = b;
  return found;
}

/** Salaire d'une semaine pour un score social donné. */
export function weeklySalary(sc: number): number {
  const b = bracketOf(sc);
  const t = Math.min(1, Math.max(0, ((Number(sc) || 0) - b.from) / (b.to - b.from)));
  return Math.round(b.salaryMin + t * (b.salaryMax - b.salaryMin));
}

/** Nombre de semaines couvertes par une période (dates "AAAA-MM-JJ" incluses). */
export function weeksIn(from: string, to: string): number {
  const days = Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;
  return Math.max(1, days) / 7;
}

/** Paie complète sur une période : salaire du palier + prime sur le chiffre. */
export function payFor(sc: number, revenue: number, weeks = 1) {
  const b = bracketOf(sc);
  const salary = Math.round(weeklySalary(sc) * weeks);
  const prime = Math.round(((Number(revenue) || 0) * b.primePct) / 100);
  return { bracket: b, salary, prime, total: salary + prime };
}
