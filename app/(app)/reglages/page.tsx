import { requirePerm } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { db } from "@/lib/supabase/admin";
import type { Grade, MemberTier, Product } from "@/lib/types";
import { ReglagesClient } from "./ReglagesClient";

export const metadata = { title: "Réglages" };

export default async function ReglagesPage() {
  const me = await requirePerm("reglages");
  const supabase = db();
  const [products, grades, tiers] = await Promise.all([
    supabase.from("products").select("*").order("category").order("sort"),
    supabase.from("grades").select("*").order("sort"),
    supabase.from("member_tiers").select("*").order("sort"),
  ]);
  return (
    <ReglagesClient
      products={(products.data ?? []) as Product[]}
      grades={(grades.data ?? []) as Grade[]}
      tiers={(tiers.data ?? []) as MemberTier[]}
      tabs={(["carte", "grades", "cartes"] as const).filter((t) => can(me, `reglages_${t}`))}
    />
  );
}
