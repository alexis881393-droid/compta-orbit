import { requirePerm } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import { RESERVABLE } from "@/lib/catalog";
import type { MemberCard, MemberTier, Partner, Product } from "@/lib/types";
import { CaisseClient } from "./CaisseClient";

export const metadata = { title: "Caisse" };

export default async function CaissePage() {
  const me = await requirePerm("caisse");
  const supabase = db();
  const today = new Date().toISOString().slice(0, 10);
  const [products, cards, tiers, partners] = await Promise.all([
    // Espaces VIP, salles et privatisations : vendus depuis la page Réservations
    supabase.from("products").select("*").eq("active", true).not("category", "in", `(${RESERVABLE.join(",")})`).order("sort"),
    supabase
      .from("member_cards")
      .select("id, number, holder_name, tier, status, expires_at")
      .eq("status", "active")
      .gte("expires_at", today)
      .order("holder_name"),
    supabase.from("member_tiers").select("*").order("sort"),
    // Seuls les partenaires qui profitent de L'Orbit ont une remise à la caisse
    supabase.from("partners").select("id, name, discount_pct, active").eq("active", true).eq("side", "client").order("name"),
  ]);

  return (
    <CaisseClient
      me={me}
      products={(products.data ?? []) as Product[]}
      cards={(cards.data ?? []) as MemberCard[]}
      tiers={(tiers.data ?? []) as MemberTier[]}
      partners={(partners.data ?? []) as Partner[]}
    />
  );
}
