import { getClient } from "@/lib/tablette";
import { TabletShell } from "./TabletShell";

export const metadata = { title: { default: "L'Orbit", template: "%s · L'Orbit" } };
export const dynamic = "force-dynamic";

export default async function TabletLayout({ children }: { children: React.ReactNode }) {
  const client = await getClient();
  return <TabletShell clientName={client?.full_name ?? null}>{children}</TabletShell>;
}
