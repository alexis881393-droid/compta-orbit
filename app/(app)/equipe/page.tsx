import { requirePerm } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { db } from "@/lib/supabase/admin";
import type { Grade, Profile } from "@/lib/types";
import { EquipeClient } from "./EquipeClient";
import { weekRefs } from "@/lib/ledger";

export const metadata = { title: "Équipe" };

export default async function EquipePage() {
  const me = await requirePerm("equipe");
  const supabase = db();
  // Chiffre de la semaine en cours (depuis la dernière clôture de la Compta)
  const weekStart = (await weekRefs())[0].start;
  const [{ data: profiles }, { data: grades }, { data: sales }] = await Promise.all([
    supabase.from("profiles").select("id, username, full_name, grade_id, active, hired_at, social_score, created_at").order("active", { ascending: false }).order("full_name"),
    supabase.from("grades").select("*").order("sort"),
    supabase.from("sales").select("employee_id, total").eq("voided", false).gt("created_at", weekStart).limit(10000),
  ]);
  const revenue: Record<string, number> = {};
  (sales ?? []).forEach((s) => {
    if (s.employee_id) revenue[s.employee_id] = (revenue[s.employee_id] ?? 0) + Number(s.total);
  });
  return <EquipeClient meId={me.id} meIsAdmin={me.isAdmin} rights={{ create: can(me, "equipe_creer"), edit: can(me, "equipe_modifier"), pwd: can(me, "equipe_mdp"), access: can(me, "equipe_acces") }} profiles={(profiles ?? []) as Profile[]} grades={(grades ?? []) as Grade[]} revenue={revenue} />;
}
