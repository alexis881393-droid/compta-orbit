import { requirePerm } from "@/lib/auth";
import { ComptaClient } from "./ComptaClient";
import { ledgerData } from "./actions";

export const metadata = { title: "Comptabilité" };

export default async function ComptaPage() {
  await requirePerm("compta");
  const res = await ledgerData();
  if (!res.ok) return <ComptaClient closings={[]} error={res.error} />;
  return <ComptaClient open={res.data.open} closings={res.data.closings} />;
}
