import { requireLevel } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { MemberTier } from "@/lib/types";
import { CartesClient } from "./CartesClient";

export const metadata = { title: "Cartes membres" };

export default async function CartesPage() {
  const me = await requireLevel(1);
  const supabase = await createClient();
  const [tiers, staff] = await Promise.all([
    supabase.from("member_tiers").select("*").order("sort"),
    supabase.from("profiles").select("id, full_name"),
  ]);
  return (
    <CartesClient
      me={me}
      tiers={(tiers.data ?? []) as MemberTier[]}
      staff={Object.fromEntries((staff.data ?? []).map((p) => [p.id, p.full_name as string]))}
    />
  );
}
