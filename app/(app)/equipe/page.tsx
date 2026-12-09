import { requirePerm } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import type { Grade, Profile } from "@/lib/types";
import { EquipeClient } from "./EquipeClient";

export const metadata = { title: "Équipe" };

export default async function EquipePage() {
  const me = await requirePerm("equipe");
  const supabase = db();
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const [{ data: profiles }, { data: grades }, { data: sales }] = await Promise.all([
    supabase.from("profiles").select("id, username, full_name, grade_id, active, hired_at, social_score, created_at").order("active", { ascending: false }).order("full_name"),
    supabase.from("grades").select("*").order("sort"),
    supabase.from("sales").select("employee_id, total").eq("voided", false).gte("created_at", monthStart.toISOString()).limit(10000),
  ]);
  const revenue: Record<string, number> = {};
  (sales ?? []).forEach((s) => {
    if (s.employee_id) revenue[s.employee_id] = (revenue[s.employee_id] ?? 0) + Number(s.total);
  });
  return <EquipeClient meId={me.id} meIsAdmin={me.isAdmin} profiles={(profiles ?? []) as Profile[]} grades={(grades ?? []) as Grade[]} revenue={revenue} />;
}
