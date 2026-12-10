import { clientCard, getClient, reservableProducts } from "@/lib/tablette";
import { CalendrierPublic } from "./CalendrierPublic";

export const metadata = { title: "Calendrier" };

export default async function TabletCalendar() {
  const client = await getClient();
  const [products, cc] = await Promise.all([reservableProducts(), client ? clientCard(client.id) : null]);
  return <CalendrierPublic products={products} loggedIn={!!client} card={cc ? { tierLabel: cc.tier.label, remaining: cc.remaining } : null} />;
}
