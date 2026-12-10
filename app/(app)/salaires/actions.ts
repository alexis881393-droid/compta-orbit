"use server";

import { must, withPerm } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import { openPeriodData, statement, type Closing } from "@/lib/ledger";
import { toInputDate } from "@/lib/format";
import type { SalaryPayment } from "@/lib/types";

export type PeriodRef = { id: string; period_start: string; period_end: string };

/** Liste des semaines clôturées (la plus récente d'abord). */
export async function listClosings() {
  return withPerm("salaires", async () => {
    return must(
      await db().from("compta_closings").select("id, period_start, period_end").order("period_end", { ascending: false }),
    ) as PeriodRef[];
  });
}

/**
 * Paie d'une semaine : la semaine en cours (closingId null, calcul en direct)
 * ou une semaine clôturée (bilan figé au moment de la clôture).
 */
export async function payrollData(closingId: string | null) {
  return withPerm("salaires", async () => {
    const sb = db();
    if (!closingId) {
      const open = await openPeriodData();
      const end = new Date().toISOString();
      const s = statement(open.sales, open.charges, open.staff, end);
      return { closed: false, period_start: open.start, period_end: end, result: s.result, lines: s.payroll, payments: [] as SalaryPayment[] };
    }
    const [closing, payments] = await Promise.all([
      sb.from("compta_closings").select("*").eq("id", closingId).single(),
      sb.from("salary_payments").select("*").eq("closing_id", closingId).order("paid_at", { ascending: false }),
    ]);
    const c = must(closing) as Closing;
    return {
      closed: true,
      period_start: c.period_start,
      period_end: c.period_end,
      result: Number(c.result),
      lines: c.payroll,
      payments: must(payments) as SalaryPayment[],
    };
  });
}

/** Versement d'un salaire pour une semaine clôturée. */
export async function paySalary(p: {
  closing_id: string;
  employee_id: string;
  sales_total: number;
  commission: number;
  base: number;
  bonus: number;
  amount: number;
  note: string | null;
}) {
  return withPerm("salaires_verser", async (me) => {
    if (p.amount < 0) throw new Error("Montant invalide");
    const c = must(await db().from("compta_closings").select("period_start, period_end").eq("id", p.closing_id).single()) as {
      period_start: string;
      period_end: string;
    };
    const end = new Date(c.period_end);
    const start = new Date(c.period_start).getTime() > 0 ? new Date(c.period_start) : end;
    must(
      await db()
        .from("salary_payments")
        .insert({ ...p, period_start: toInputDate(start), period_end: toInputDate(end), paid_by: me.id }),
    );
    return null;
  });
}

export async function deleteSalary(id: string) {
  return withPerm("salaires_verser", async () => {
    must(await db().from("salary_payments").delete().eq("id", id));
    return null;
  });
}
