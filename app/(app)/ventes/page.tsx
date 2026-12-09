import { requireLevel } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { VentesClient } from "./VentesClient";

export const metadata = { title: "Ventes" };

export default async function VentesPage() {
  const me = await requireLevel(1);
  const supabase = await createClient();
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
