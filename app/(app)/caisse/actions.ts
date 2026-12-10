"use server";

import { must, withPerm } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import { can } from "@/lib/permissions";
import type { Payment } from "@/lib/types";
import { openPeriodData, statement } from "@/lib/ledger";

/**
 * Mes ventes du jour + mon chiffre et ma paie depuis la dernière clôture de la Compta
 * (salaire du palier SC + prime si elle est débloquée).
 */
export async function myStats(dayIso: string) {
  return withPerm("caisse", async (me) => {
    const open = await openPeriodData();
    const now = new Date().toISOString();
    const s = statement(open.sales, open.charges, open.staff, now);
    const mine = s.payroll.find((l) => l.id === me.id);
    const dayStart = new Date(dayIso).getTime();
    const today = open.sales.filter((r) => r.employee_id === me.id && new Date(r.created_at).getTime() >= dayStart);
    const weekRevenue = mine?.revenue ?? 0;
    const weekSalary = (mine?.salary ?? 0) + (mine?.prime ?? 0);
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
  return withPerm("caisse", async (me) => {
    if (input.memberId && !can(me, "caisse_membre")) throw new Error("Vous n'avez pas le droit d'appliquer une carte membre.");
    if (input.partnerId && !can(me, "caisse_partenaire")) throw new Error("Vous n'avez pas le droit d'appliquer un partenaire.");
    return must(
      await db().rpc("create_sale", {
        p_employee: me.id,
        p_items: input.items,
        p_payment: input.payment,
        p_member_id: input.memberId,
        p_partner_id: input.partnerId,
        p_customer: input.customer,
        p_note: input.note,
      }),
    ) as string;
  });
}
