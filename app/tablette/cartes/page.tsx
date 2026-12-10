import { db } from "@/lib/supabase/admin";
import { clientCard, getClient, reservableProducts, tiersList } from "@/lib/tablette";
import type { CardRequest } from "@/lib/types";
import { CartesPublic } from "./CartesPublic";

export const metadata = { title: "Cartes membres" };

export default async function TabletCards() {
  const client = await getClient();
  const [tiers, products, cc, req] = await Promise.all([
    tiersList(),
    reservableProducts(),
    client ? clientCard(client.id) : null,
    client
      ? db().from("card_requests").select("*").eq("client_id", client.id).order("created_at", { ascending: false }).limit(1).maybeSingle()
      : null,
  ]);
  const request = (req?.data ?? null) as CardRequest | null;
  return (
    <CartesPublic
      tiers={tiers}
      products={products}
      client={client}
      card={cc ? { card: cc.card, tier: cc.tier, remaining: cc.remaining } : null}
      request={request && (request.status === "demande" || request.status === "acceptee" || (request.status === "refusee" && !cc)) ? request : null}
    />
  );
}
