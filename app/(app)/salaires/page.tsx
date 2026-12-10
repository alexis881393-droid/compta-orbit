import { requirePerm } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { SalairesClient } from "./SalairesClient";
import { listClosings } from "./actions";

export const metadata = { title: "Salaires" };

export default async function SalairesPage() {
  const me = await requirePerm("salaires");
  const res = await listClosings();
  return <SalairesClient closings={res.ok ? res.data : []} canPay={can(me, "salaires_verser")} />;
}
