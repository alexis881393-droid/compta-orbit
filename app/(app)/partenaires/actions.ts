"use server";

import { must, withPerm } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import { can } from "@/lib/permissions";
import { fetchAll } from "@/lib/fetch-all";
import type { Partner } from "@/lib/types";

export type PartnerAgg = { sales: number; revenue: number; discount: number; charges: number };

export async function partnersOverview(range: { gteIso: string; lteIso: string }) {
  return withPerm("partenaires", async (me) => {
    const sb = db();
    const full = can(me, "partenaires_clients") || can(me, "partenaires_gerer");
    // Droit de base : uniquement les partenaires dont L'Orbit profite, sans les chiffres
    if (!full) {
      const rows = must(await sb.from("partners").select("*").eq("side", "orbit").eq("active", true).order("name")) as Partner[];
      return { partners: rows, agg: {} as Record<string, PartnerAgg>, full };
    }
    const [partners, sales, charges] = await Promise.all([
      sb.from("partners").select("*").order("active", { ascending: false }).order("name"),
      fetchAll<{ partner_id: string; total: number; discount: number }>((a, b) =>
        sb.from("sales").select("partner_id, total, discount").not("partner_id", "is", null).eq("voided", false).gte("created_at", range.gteIso).lte("created_at", range.lteIso).range(a, b),
      ),
      fetchAll<{ partner_id: string; amount: number }>((a, b) =>
        sb.from("charges").select("partner_id, amount").not("partner_id", "is", null).gte("created_at", range.gteIso).lte("created_at", range.lteIso).range(a, b),
      ),
    ]);
    const agg: Record<string, PartnerAgg> = {};
    const get = (id: string) => (agg[id] ??= { sales: 0, revenue: 0, discount: 0, charges: 0 });
    sales.forEach((s) => {
      const a = get(s.partner_id);
      a.sales++;
      a.revenue += Number(s.total);
      a.discount += Number(s.discount);
    });
    charges.forEach((c) => (get(c.partner_id).charges += Number(c.amount)));
    return { partners: must(partners) as Partner[], agg, full };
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
