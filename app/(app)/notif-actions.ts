"use server";

import { getMe } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { db } from "@/lib/supabase/admin";

export type NotifCounts = Record<string, number>;

/** Demandes en attente (tablette publique, inscriptions d'employés), par page du menu. */
export async function notifCounts(): Promise<NotifCounts> {
  const me = await getMe();
  if (!me || me.level < 1) return {};
  const sb = db();
  const [resas, cards, signups] = await Promise.all([
    can(me, "reservations")
      ? sb.from("reservations").select("id", { count: "exact", head: true }).eq("status", "en_attente").gte("starts_at", new Date(Date.now() - 12 * 3600e3).toISOString())
      : null,
    can(me, "cartes") ? sb.from("card_requests").select("id", { count: "exact", head: true }).in("status", ["demande", "acceptee"]) : null,
    can(me, "equipe_acces") ? sb.from("profiles").select("id", { count: "exact", head: true }).eq("active", false).is("grade_id", null) : null,
  ]);
  return {
    "/reservations": resas?.count ?? 0,
    "/cartes": cards?.count ?? 0,
    "/equipe": signups?.count ?? 0,
  };
}
