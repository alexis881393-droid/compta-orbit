"use server";

import { revalidatePath } from "next/cache";
import { must, withPerm } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import { fetchAll } from "@/lib/fetch-all";
import { openPeriodData, statement, type Closing } from "@/lib/ledger";
import type { Charge, Sale } from "@/lib/types";

/** Période en cours (depuis la dernière clôture) + toutes les clôtures archivées. */
export async function ledgerData() {
  return withPerm("compta", async () => {
    const [open, closings] = await Promise.all([
      openPeriodData(),
      db().from("compta_closings").select("*").order("period_end", { ascending: false }),
    ]);
    const now = new Date().toISOString();
    return {
      open: { start: open.start, end: now, ...statement(open.sales, open.charges, open.staff, now) },
      closings: must(closings) as Closing[],
    };
  });
}

/** Ventes (avec articles) et charges d'une période, pour le détail d'une archive. */
export async function periodDetail(startIso: string, endIso: string) {
  return withPerm("compta", async () => {
    const sb = db();
    const [sales, charges] = await Promise.all([
      fetchAll<Sale>((a, b) =>
        sb.from("sales").select("*, sale_items(*)").gt("created_at", startIso).lte("created_at", endIso).order("created_at", { ascending: false }).range(a, b),
      ),
      fetchAll<Charge>((a, b) => sb.from("charges").select("*").gt("created_at", startIso).lte("created_at", endIso).order("spent_at").range(a, b)),
    ]);
    return { sales, charges };
  });
}

/** Clôture la période en cours : fige son bilan dans les archives et repart de zéro. */
export async function closePeriod() {
  return withPerm("compta_cloturer", async (me) => {
    const open = await openPeriodData();
    const end = new Date().toISOString();
    const s = statement(open.sales, open.charges, open.staff, end);
    const row = must(
      await db()
        .from("compta_closings")
        .insert({ period_start: open.start, period_end: end, ...s, closed_by: me.id })
        .select("*")
        .single(),
    ) as Closing;
    revalidatePath("/compta");
    revalidatePath("/caisse");
    revalidatePath("/salaires");
    return row;
  });
}
