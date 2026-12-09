import { requireLevel } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { MemberCard, MemberTier, Partner, Product } from "@/lib/types";
import { CaisseClient } from "./CaisseClient";

export const metadata = { title: "Caisse" };

export default async function CaissePage() {
  const me = await requireLevel(1);
  const supabase = await createClient();
  const today = new Date().toISOString().slice(0, 10);
  const [products, cards, tiers, partners] = await Promise.all([
    supabase.from("products").select("*").eq("active", true).order("sort"),
    supabase
      .from("member_cards")
      .select("id, number, holder_name, tier, status, expires_at")
      .eq("status", "active")
      .gte("expires_at", today)
      .order("holder_name"),
    supabase.from("member_tiers").select("*").order("sort"),
    supabase.from("partners").select("id, name, discount_pct, active").eq("active", true).order("name"),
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
