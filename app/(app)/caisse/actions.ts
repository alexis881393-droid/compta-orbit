"use server";

import { must, withLevel } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import type { Payment } from "@/lib/types";
import { payFor } from "@/lib/payroll";

/** Mes ventes du jour + mon chiffre et ma paie de la semaine (salaire du palier SC + prime), comme la page Salaires. */
export async function myStats(dayIso: string, weekIso: string) {
  return withLevel(1, async (me) => {
    const [salesRes, profRes] = await Promise.all([
      db().from("sales").select("total, created_at").eq("employee_id", me.id).eq("voided", false).gte("created_at", weekIso),
      db().from("profiles").select("social_score").eq("id", me.id).maybeSingle(),
    ]);
    const rows = must(salesRes) as { total: number; created_at: string }[];
    const sc = Number((profRes.data as { social_score?: number } | null)?.social_score ?? 0);
    const dayStart = new Date(dayIso).getTime();
    const today = rows.filter((r) => new Date(r.created_at).getTime() >= dayStart);
    const weekRevenue = rows.reduce((s, r) => s + Number(r.total), 0);
    const weekSalary = payFor(sc, weekRevenue).total;
    return {
      count: today.length,
      total: today.reduce((s, r) => s + Number(r.total), 0),
      weekRevenue,
      weekSalary,
    };
  });
}

export async function createSale(input: {
  items: { product_id: string; qty: number; custom_price: number | null }[];
  payment: Payment;
  memberId: string | null;
  partnerId: string | null;
  customer: string | null;
  note: string | null;
}) {
  return withLevel(1, async (me) =>
    must(
      await db().rpc("create_sale", {
        p_employee: me.id,
        p_items: input.items,
        p_payment: input.payment,
        p_member_id: input.memberId,
        p_partner_id: input.partnerId,
        p_customer: input.customer,
        p_note: input.note,
      }),
    ) as string,
  );
}
