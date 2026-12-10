import { getClient } from "@/lib/tablette";
import { TabletShell } from "./TabletShell";
import { Compte } from "./compte/Compte";

export const metadata = { title: { default: "L'Orbit", template: "%s · L'Orbit" } };
export const dynamic = "force-dynamic";

export default async function TabletLayout({ children }: { children: React.ReactNode }) {
  const client = await getClient();
  // Tablette réservée aux clients connectés : sans compte, seul l'écran de connexion / création est visible
  return <TabletShell clientName={client?.full_name ?? null}>{client ? children : <Compte client={null} reservations={[]} />}</TabletShell>;
}
