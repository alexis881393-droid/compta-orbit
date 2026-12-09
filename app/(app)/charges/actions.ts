"use server";

import { must, withLevel } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import { fetchAll } from "@/lib/fetch-all";
import type { Charge, ChargeCategory, Payment } from "@/lib/types";

export async function listCharges(from: string, to: string) {
  return withLevel(2, async () => {
    const sb = db();
    return fetchAll<Charge>((a, b) =>
      sb.from("charges").select("*").gte("spent_at", from).lte("spent_at", to).order("spent_at", { ascending: false }).order("created_at", { ascending: false }).range(a, b),
    );
  });
}

export async function addCharge(c: {
  label: string;
  category: ChargeCategory;
  amount: number;
  spent_at: string;
  supplier: string | null;
  partner_id: string | null;
  payment_method: Payment;
  note: string | null;
}) {
  return withLevel(2, async (me) => {
    if (!(c.amount > 0)) throw new Error("Montant invalide");
    must(await db().from("charges").insert({ ...c, employee_id: me.id }));
    return null;
  });
}

export async function deleteCharge(id: string) {
  return withLevel(2, async (me) => {
    let q = db().from("charges").delete().eq("id", id);
    // Un manager ne supprime que ses propres saisies, la Direction tout
    if (me.level < 3) q = q.eq("employee_id", me.id);
    must(await q);
    return null;
  });
}
