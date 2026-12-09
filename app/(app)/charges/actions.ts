"use server";

import { must, withPerm } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import { fetchAll } from "@/lib/fetch-all";
import type { Charge, ChargeCategory, Payment } from "@/lib/types";
import { can } from "@/lib/permissions";

export async function listCharges(from: string, to: string) {
  return withPerm("charges", async () => {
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
  return withPerm("charges", async (me) => {
    if (!(c.amount > 0)) throw new Error("Montant invalide");
    must(await db().from("charges").insert({ ...c, employee_id: me.id }));
    return null;
  });
}

export async function deleteCharge(id: string) {
  return withPerm("charges", async (me) => {
    let q = db().from("charges").delete().eq("id", id);
    // Sans le droit « charges des autres », on ne supprime que ses propres saisies
    if (!can(me, "charges_toutes")) q = q.eq("employee_id", me.id);
    must(await q);
    return null;
  });
}
