"use server";

import { must, withPerm } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import { fetchAll } from "@/lib/fetch-all";
import type { Payment, Sale, SaleSource } from "@/lib/types";
import { can } from "@/lib/permissions";

export async function listSales(f: { gteIso: string; lteIso: string; employee: string; source: SaleSource | ""; payment: Payment | "" }) {
  return withPerm("ventes", async (me) => {
    // Sans le droit « ventes de toute l'équipe », on ne voit que ses propres ventes
    const employee = can(me, "ventes_toutes") ? f.employee : me.id;
    const sb = db();
    return fetchAll<Sale>((a, b) => {
      let q = sb.from("sales").select("*, sale_items(*)").gte("created_at", f.gteIso).lte("created_at", f.lteIso).order("created_at", { ascending: false });
      if (employee) q = q.eq("employee_id", employee);
      if (f.source) q = q.eq("source", f.source);
      if (f.payment) q = q.eq("payment_method", f.payment);
      return q.range(a, b);
    });
  });
}

export async function voidSale(id: string, reason: string) {
  return withPerm("ventes_annuler", async (me) => {
    must(await db().rpc("void_sale", { p_employee: me.id, p_id: id, p_reason: reason }));
    return null;
  });
}
