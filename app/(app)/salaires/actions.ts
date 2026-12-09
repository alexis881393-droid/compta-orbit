"use server";

import { must, withLevel } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import { fetchAll } from "@/lib/fetch-all";
import type { Grade, Profile, SalaryPayment } from "@/lib/types";

export async function payrollData(range: { gteIso: string; lteIso: string; from: string; to: string }) {
  return withLevel(3, async () => {
    const sb = db();
    const [profiles, sales, payments, charges] = await Promise.all([
      sb.from("profiles").select("id, username, full_name, grade_id, active, hired_at, social_score, created_at, grade:grades(*)").order("full_name"),
      fetchAll<{ employee_id: string; total: number }>((a, b) =>
        sb.from("sales").select("employee_id, total").eq("voided", false).gte("created_at", range.gteIso).lte("created_at", range.lteIso).range(a, b),
      ),
      sb.from("salary_payments").select("*").lte("period_start", range.to).gte("period_end", range.from).order("paid_at", { ascending: false }),
      fetchAll<{ amount: number }>((a, b) => sb.from("charges").select("amount").gte("spent_at", range.from).lte("spent_at", range.to).range(a, b)),
    ]);
    return {
      staff: must(profiles) as unknown as (Profile & { grade: Grade | null })[],
      sales,
      payments: must(payments) as SalaryPayment[],
      chargesTotal: charges.reduce((t, c) => t + Number(c.amount), 0),
    };
  });
}

export async function paySalary(p: {
  employee_id: string;
  period_start: string;
  period_end: string;
  sales_total: number;
  commission: number;
  base: number;
  bonus: number;
  amount: number;
  note: string | null;
}) {
  return withLevel(3, async (me) => {
    if (p.amount < 0) throw new Error("Montant invalide");
    must(await db().from("salary_payments").insert({ ...p, paid_by: me.id }));
    return null;
  });
}

export async function deleteSalary(id: string) {
  return withLevel(3, async () => {
    must(await db().from("salary_payments").delete().eq("id", id));
    return null;
  });
}
