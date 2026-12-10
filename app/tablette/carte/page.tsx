import { db } from "@/lib/supabase/admin";
import { RESERVABLE } from "@/lib/catalog";
import { clientCard, getClient } from "@/lib/tablette";
import type { Product } from "@/lib/types";
import { CarteMenu } from "./CarteMenu";

export const metadata = { title: "La carte" };

export default async function TabletMenu() {
  const client = await getClient();
  const [{ data }, cc] = await Promise.all([
    db().from("products").select("*").eq("active", true).not("category", "in", `(${RESERVABLE.join(",")})`).order("sort"),
    client ? clientCard(client.id) : null,
  ]);
  return (
    <CarteMenu
      products={(data ?? []) as Product[]}
      member={cc && Number(cc.tier.bar_discount_pct) > 0 ? { label: cc.tier.label, pct: Number(cc.tier.bar_discount_pct) } : null}
    />
  );
}
