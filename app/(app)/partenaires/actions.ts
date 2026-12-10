"use server";

import { must, withPerm } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import { can } from "@/lib/permissions";
import type { Partner } from "@/lib/types";

export async function partnersList() {
  return withPerm("partenaires", async (me) => {
    const full = can(me, "partenaires_clients") || can(me, "partenaires_gerer");
    let q = db().from("partners").select("*").order("active", { ascending: false }).order("name");
    // Droit de base : uniquement les avantages dont L'Orbit profite, partenaires actifs
    if (!full) q = q.eq("side", "orbit").eq("active", true);
    return { partners: must(await q) as Partner[], full };
  });
}

export async function savePartner(id: string | undefined, p: Omit<Partner, "id" | "created_at">) {
  return withPerm("partenaires_gerer", async () => {
    const clean = {
      name: p.name.trim(),
      kind: p.kind,
      contact_name: p.contact_name || null,
      phone: p.phone || null,
      side: p.side === "orbit" ? "orbit" : "client",
      // La remise caisse et la commission n'existent que côté « client », l'avantage L'Orbit que côté « orbit »
      discount_pct: p.side === "orbit" ? 0 : p.discount_pct,
      commission_pct: p.side === "orbit" ? 0 : p.commission_pct,
      orbit_pct: p.side === "orbit" ? p.orbit_pct : 0,
      notes: p.notes || null,
      active: p.active,
    };
    const sb = db();
    if (id) must(await sb.from("partners").update(clean).eq("id", id));
    else must(await sb.from("partners").insert(clean));
    return null;
  });
}
