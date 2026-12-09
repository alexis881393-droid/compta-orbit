/**
 * Règles de paie de L'Orbit, selon le score social (SC) de l'employé.
 *
 * - Salaire : fourchette par palier, versée chaque semaine. Le montant exact
 *   suit la position du SC dans le palier (bas du palier = minimum, haut = maximum).
 * - Prime : % du chiffre d'affaires réalisé par l'employé sur la période.
 *   Elle n'est débloquée que si L'Orbit est en positif (chiffre − charges − salaires > 0)
 *   ET que le chiffre de l'employé dépasse son salaire.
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

export type PayStaff = { id: string; full_name: string; social_score: number; active: boolean; hired_at: string; is_admin?: boolean };

export type PayLine = {
  id: string;
  name: string;
  active: boolean;
  sc: number;
  bracket: Bracket;
  revenue: number;
  salary: number;
  prime: number;
  /** Raison du blocage de la prime, sinon null. */
  primeLocked: "orbit" | "chiffre" | null;
};

/**
 * Paie de toute l'équipe sur une période, avec les conditions de déblocage des primes.
 * Employés comptés : embauchés avant la fin de période, actifs ou ayant vendu.
 * Les admins n'ont ni salaire ni prime : ils ne sont pas comptés.
 */
export function computePayroll(input: {
  staff: PayStaff[];
  revenueByEmp: Map<string, number>;
  revenue: number;
  charges: number;
  from: string;
  to: string;
}) {
  const weeks = weeksIn(input.from, input.to);
  const base = input.staff
    .filter((p) => !p.is_admin && p.hired_at <= input.to && (p.active || input.revenueByEmp.has(p.id)))
    .map((p) => {
      const revenue = input.revenueByEmp.get(p.id) ?? 0;
      return { p, revenue, bracket: bracketOf(p.social_score), salary: Math.round(weeklySalary(p.social_score) * weeks) };
    });
  const salaries = base.reduce((t, l) => t + l.salary, 0);
  const result = input.revenue - input.charges - salaries;
  const orbitPositive = result > 0;
  const lines: PayLine[] = base
    .map(({ p, revenue, bracket, salary }) => {
      const primeLocked = !orbitPositive ? "orbit" : revenue <= salary ? "chiffre" : null;
      return {
        id: p.id,
        name: p.full_name,
        active: p.active,
        sc: p.social_score,
        bracket,
        revenue,
        salary,
        prime: primeLocked ? 0 : Math.round((revenue * bracket.primePct) / 100),
        primeLocked,
      } satisfies PayLine;
    })
    .sort((x, y) => y.revenue - x.revenue || x.name.localeCompare(y.name));
  const primes = lines.reduce((t, l) => t + l.prime, 0);
  return { lines, salaries, primes, result, orbitPositive };
}

export const PRIME_LOCK_LABEL = {
  orbit: "Prime bloquée : L'Orbit n'est pas en positif",
  chiffre: "Prime bloquée : chiffre inférieur au salaire",
} as const;
