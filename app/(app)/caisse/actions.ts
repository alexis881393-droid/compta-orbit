"use server";

import { must, withLevel } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import type { Payment } from "@/lib/types";

export async function myDay(sinceIso: string) {
  return withLevel(1, async (me) => {
    const rows = must(
      await db().from("sales").select("total").eq("employee_id", me.id).eq("voided", false).gte("created_at", sinceIso),
    ) as { total: number }[];
    return { count: rows.length, total: rows.reduce((s, r) => s + Number(r.total), 0) };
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
