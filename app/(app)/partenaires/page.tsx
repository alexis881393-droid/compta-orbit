import { requirePerm } from "@/lib/auth";
import { weekRefs } from "@/lib/ledger";
import { can } from "@/lib/permissions";
import { PartenairesClient } from "./PartenairesClient";

export const metadata = { title: "Partenaires" };

export default async function PartenairesPage() {
  const me = await requirePerm("partenaires");
  return <PartenairesClient weeks={await weekRefs()} canManage={can(me, "partenaires_gerer")} />;
}
