import { requireLevel } from "@/lib/auth";
import { SalairesClient } from "./SalairesClient";
import { listClosings } from "./actions";

export const metadata = { title: "Salaires" };

export default async function SalairesPage() {
  await requireLevel(3);
  const res = await listClosings();
  return <SalairesClient closings={res.ok ? res.data : []} />;
}
