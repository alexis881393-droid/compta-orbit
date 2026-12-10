import { requirePerm } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { ComptaClient } from "./ComptaClient";
import { ledgerData } from "./actions";

export const metadata = { title: "Comptabilité" };

export default async function ComptaPage() {
  const me = await requirePerm("compta");
  const canClose = can(me, "compta_cloturer");
  const res = await ledgerData();
  if (!res.ok) return <ComptaClient closings={[]} error={res.error} canClose={canClose} />;
  return <ComptaClient open={res.data.open} closings={res.data.closings} canClose={canClose} />;
}
