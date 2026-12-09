import { requirePerm } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import { VentesClient } from "./VentesClient";

export const metadata = { title: "Ventes" };

export default async function VentesPage() {
  const me = await requirePerm("ventes");
  const supabase = db();
  const [{ data: staff }, { data: partners }] = await Promise.all([
    supabase.from("profiles").select("id, full_name, active").order("full_name"),
    supabase.from("partners").select("id, name"),
  ]);
  return (
    <VentesClient
      me={me}
      staff={(staff ?? []) as { id: string; full_name: string; active: boolean }[]}
      partners={Object.fromEntries((partners ?? []).map((p) => [p.id, p.name as string]))}
    />
  );
}
