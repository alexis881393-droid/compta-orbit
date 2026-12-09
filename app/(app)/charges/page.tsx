import { requireLevel } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Partner } from "@/lib/types";
import { ChargesClient } from "./ChargesClient";

export const metadata = { title: "Charges" };

export default async function ChargesPage() {
  const me = await requireLevel(2);
  const supabase = await createClient();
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
