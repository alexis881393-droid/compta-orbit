import { clientCard, getClient, tonight, publicEvents, reservableProducts } from "@/lib/tablette";
import { Accueil } from "./Accueil";

export const metadata = { title: "Soirées" };

export default async function TabletHome() {
  const client = await getClient();
  const [events, products, cc] = await Promise.all([publicEvents(tonight()), reservableProducts(), client ? clientCard(client.id) : null]);
  return (
    <Accueil
      events={events.slice(0, 24)}
      products={products}
      loggedIn={!!client}
      card={cc ? { tierLabel: cc.tier.label, remaining: cc.remaining } : null}
    />
  );
}
