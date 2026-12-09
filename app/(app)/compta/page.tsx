import { requireLevel } from "@/lib/auth";
import { ComptaClient } from "./ComptaClient";
import { ledgerData } from "./actions";

export const metadata = { title: "Comptabilité" };

export default async function ComptaPage() {
  await requireLevel(3);
  const res = await ledgerData();
  return <ComptaClient initial={res.ok ? res.data : undefined} />;
}
