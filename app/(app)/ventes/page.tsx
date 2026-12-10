import { requirePerm } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import { VentesClient } from "./VentesClient";
import { weekRefs } from "@/lib/ledger";

export const metadata = { title: "Ventes" };

export default async function VentesPage() {
  const me = await requirePerm("ventes");
  const supabase = db();
  const [{ data: staff }, { data: partners }, weeks] = await Promise.all([
    supabase.from("profiles").select("id, full_name, active").order("full_name"),
    supabase.from("partners").select("id, name"),
    weekRefs(),
  ]);
  return (
    <VentesClient
      me={me}
      weeks={weeks}
      staff={(staff ?? []) as { id: string; full_name: string; active: boolean }[]}
      partners={Object.fromEntries((partners ?? []).map((p) => [p.id, p.name as string]))}
    />
  );
}
