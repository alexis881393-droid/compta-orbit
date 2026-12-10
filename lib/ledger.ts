import "server-only";
import { db } from "@/lib/supabase/admin";
import { fetchAll } from "@/lib/fetch-all";
import { must } from "@/lib/auth";
import { computePayroll, type PayLine, type PayStaff } from "@/lib/payroll";
import { addDays, toInputDate } from "@/lib/format";
import type { Charge, SaleSource } from "@/lib/types";
import type { WeekRef } from "@/lib/weeks";

/** Part reversée à la holding sur le résultat après primes (s'il est positif). */
export const HOLDING = { name: "Trivium Capital Group", pct: 50 };

export type SaleLite = { created_at: string; total: number; employee_id: string | null; source: SaleSource };

export type Closing = {
  id: string;
  period_start: string;
  period_end: string;
  sales_count: number;
  revenue: number;
  charges: number;
  salaries: number;
  primes: number;
  result: number;
  after_primes: number;
  holding: number;
  net: number;
  payroll: PayLine[];
  closed_by: string | null;
  closed_at: string;
};

/** Bilan d'une période : chiffre − charges − salaires, − primes, − part holding. */
export function statement(sales: SaleLite[], charges: Pick<Charge, "amount">[], staff: PayStaff[], endIso: string) {
  const byEmp = new Map<string, number>();
  let revenue = 0;
  for (const s of sales) {
    const t = Number(s.total);
    revenue += t;
    if (s.employee_id) byEmp.set(s.employee_id, (byEmp.get(s.employee_id) ?? 0) + t);
  }
  const chargesTotal = charges.reduce((t, c) => t + Number(c.amount), 0);
  // Une période de clôture = une semaine de salaire
  const to = toInputDate(new Date(endIso));
  const from = toInputDate(addDays(new Date(endIso), -6));
  const pay = computePayroll({ staff, revenueByEmp: byEmp, revenue, charges: chargesTotal, from, to });
  const afterPrimes = pay.result - pay.primes;
  const holding = afterPrimes > 0 ? Math.round((afterPrimes * HOLDING.pct) / 100) : 0;
  return {
    sales_count: sales.length,
    revenue,
    charges: chargesTotal,
    salaries: pay.salaries,
    primes: pay.primes,
    result: pay.result,
    after_primes: afterPrimes,
    holding,
    net: afterPrimes - holding,
    payroll: pay.lines,
  };
}

/** Début de la période en cours : fin de la dernière clôture (ou le début des temps). */
export async function openPeriodStart(): Promise<string> {
  const { data, error } = await db().from("compta_closings").select("period_end").order("period_end", { ascending: false }).limit(1).maybeSingle();
  if (error) throw new Error("Table des clôtures absente : exécutez supabase/05_clotures.sql dans Supabase.");
  return (data?.period_end as string | undefined) ?? new Date(0).toISOString();
}

/** Données brutes de la période en cours. */
export async function openPeriodData() {
  const start = await openPeriodStart();
  const sb = db();
  const [sales, charges, staff] = await Promise.all([
    fetchAll<SaleLite>((a, b) =>
      sb.from("sales").select("created_at, total, employee_id, source").eq("voided", false).gt("created_at", start).order("created_at").range(a, b),
    ),
    fetchAll<Charge>((a, b) => sb.from("charges").select("*").gt("created_at", start).order("created_at").range(a, b)),
    sb.from("profiles").select("id, full_name, social_score, active, hired_at, grade:grades(*)").order("full_name"),
  ]);
  type Row = Omit<PayStaff, "is_admin"> & { grade: { is_admin?: boolean } | { is_admin?: boolean }[] | null };
  const rows = must(staff) as unknown as Row[];
  return {
    start,
    sales,
    charges,
    staff: rows.map(({ grade, ...p }) => ({ ...p, is_admin: !!(Array.isArray(grade) ? grade[0] : grade)?.is_admin })) as PayStaff[],
  };
}

/** Semaine en cours + semaines clôturées (la plus récente d'abord), pour les sélecteurs de semaine. */
export async function weekRefs(): Promise<WeekRef[]> {
  const { data, error } = await db().from("compta_closings").select("id, period_start, period_end").order("period_end", { ascending: false });
  if (error) return [{ id: "current", start: new Date(0).toISOString(), end: null }];
  const rows = (data ?? []) as { id: string; period_start: string; period_end: string }[];
  return [
    { id: "current", start: rows[0]?.period_end ?? new Date(0).toISOString(), end: null },
    ...rows.map((r) => ({ id: r.id, start: r.period_start, end: r.period_end })),
  ];
}
