import { requirePerm } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { PartenairesClient } from "./PartenairesClient";

export const metadata = { title: "Partenaires" };

export default async function PartenairesPage() {
  const me = await requirePerm("partenaires");
  return <PartenairesClient canManage={can(me, "partenaires_gerer")} />;
}
