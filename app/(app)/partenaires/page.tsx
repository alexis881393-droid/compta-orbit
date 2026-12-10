import { requirePerm } from "@/lib/auth";
import { weekRefs } from "@/lib/ledger";
import { PartenairesClient } from "./PartenairesClient";

export const metadata = { title: "Partenaires" };

export default async function PartenairesPage() {
  await requirePerm("partenaires");
  return <PartenairesClient weeks={await weekRefs()} />;
}
