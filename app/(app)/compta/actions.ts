"use server";

import { must, withLevel } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import { fetchAll } from "@/lib/fetch-all";
import type { Charge, Sale, SaleSource } from "@/lib/types";

export type SaleLite = { created_at: string; total: number; employee_id: string | null; source: SaleSource };
export type StaffLite = { id: string; full_name: string; social_score: number; active: boolean; hired_at: string };

/** Tout l'historique utile au calcul des semaines (ventes non annulées, charges, employés). */
export async function ledgerData() {
  return withLevel(3, async () => {
    const sb = db();
    const [sales, charges, staff] = await Promise.all([
      fetchAll<SaleLite>((a, b) =>
        sb.from("sales").select("created_at, total, employee_id, source").eq("voided", false).order("created_at").range(a, b),
      ),
      fetchAll<Charge>((a, b) => sb.from("charges").select("*").order("spent_at").range(a, b)),
      sb.from("profiles").select("id, full_name, social_score, active, hired_at").order("full_name"),
    ]);
    return { sales, charges, staff: must(staff) as StaffLite[] };
  });
}

/** Ventes détaillées d'une semaine (articles compris), annulées incluses pour mémoire. */
export async function weekSales(gteIso: string, lteIso: string) {
  return withLevel(3, async () => {
    const sb = db();
    return fetchAll<Sale>((a, b) =>
      sb.from("sales").select("*, sale_items(*)").gte("created_at", gteIso).lte("created_at", lteIso).order("created_at", { ascending: false }).range(a, b),
    );
  });
}
