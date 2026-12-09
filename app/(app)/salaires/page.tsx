import { requireLevel } from "@/lib/auth";
import { SalairesClient } from "./SalairesClient";

export const metadata = { title: "Salaires" };

export default async function SalairesPage() {
  await requireLevel(3);
  return <SalairesClient />;
}
