import { requirePerm } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import type { Partner } from "@/lib/types";
import { ChargesClient } from "./ChargesClient";

export const metadata = { title: "Charges" };

export default async function ChargesPage() {
  const me = await requirePerm("charges");
  const supabase = db();
  const [{ data: partners }, { data: staff }] = await Promise.all([
    supabase.from("partners").select("*").order("name"),
    supabase.from("profiles").select("id, full_name"),
  ]);
  return (
    <ChargesClient
      me={me}
      partners={(partners ?? []) as Partner[]}
      staff={Object.fromEntries((staff ?? []).map((p) => [p.id, p.full_name as string]))}
    />
  );
}
