"use server";

import { withLevel } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import { fetchAll } from "@/lib/fetch-all";
import type { Charge, Payment, SaleSource, SalaryPayment } from "@/lib/types";

export type SaleLite = { created_at: string; total: number; source: SaleSource; payment_method: Payment };

export async function ledgerData(range: { gteIso: string; lteIso: string; from: string; to: string }) {
  return withLevel(3, async () => {
    const sb = db();
    const [sales, charges, salaries] = await Promise.all([
      fetchAll<SaleLite>((a, b) =>
        sb.from("sales").select("created_at, total, source, payment_method").eq("voided", false).gte("created_at", range.gteIso).lte("created_at", range.lteIso).range(a, b),
      ),
      fetchAll<Charge>((a, b) => sb.from("charges").select("*").gte("spent_at", range.from).lte("spent_at", range.to).range(a, b)),
      fetchAll<SalaryPayment>((a, b) => sb.from("salary_payments").select("*").gte("paid_at", range.gteIso).lte("paid_at", range.lteIso).range(a, b)),
    ]);
    return { sales, charges, salaries };
  });
}
