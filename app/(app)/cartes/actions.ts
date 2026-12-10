"use server";

import { must, withPerm } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import type { MemberCard, Payment, TierKey } from "@/lib/types";
import { can } from "@/lib/permissions";

export async function listCards() {
  return withPerm("cartes", async () => must(await db().from("member_cards").select("*").order("created_at", { ascending: false })) as MemberCard[]);
}

export async function createCard(input: { holder: string; phone: string; tier: TierKey; score: number; payment: Payment; note: string }) {
  return withPerm("cartes_creer", async (me) => {
    // Carte Black et dérogation au score minimum : droit "cartes_direction"
    if (!can(me, "cartes_direction")) {
      if (input.tier === "black") throw new Error("La carte Black est attribuée par la Direction uniquement.");
      const { data: t } = await db().from("member_tiers").select("min_score").eq("tier", input.tier).maybeSingle();
      const min = Number((t as { min_score?: number } | null)?.min_score ?? 0);
      if ((Number(input.score) || 0) < min) throw new Error(`Score social insuffisant : ${min} SC minimum.`);
    }
    return must(
      await db().rpc("create_member_card", {
        p_employee: me.id,
        p_holder: input.holder,
        p_phone: input.phone,
        p_tier: input.tier,
        p_score: input.score,
        p_payment: input.payment,
        p_note: input.note,
      }),
    ) as string;
  });
}

export async function renewCard(id: string, payment: Payment) {
  return withPerm("cartes_renouveler", async (me) => must(await db().rpc("renew_member_card", { p_employee: me.id, p_id: id, p_payment: payment })) as string);
}

export async function setCardStatus(id: string, status: "active" | "suspendue") {
  return withPerm("cartes_statut", async () => {
    if (status !== "active" && status !== "suspendue") throw new Error("Statut invalide");
    must(await db().from("member_cards").update({ status }).eq("id", id));
    return null;
  });
}
