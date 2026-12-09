import { requireLevel } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Grade, MemberTier, Product } from "@/lib/types";
import { ReglagesClient } from "./ReglagesClient";

export const metadata = { title: "Réglages" };

export default async function ReglagesPage() {
  await requireLevel(3);
  const supabase = await createClient();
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
    />
  );
}
