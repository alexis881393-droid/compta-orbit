"use server";

import { must, withLevel } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import type { MemberCard, Payment, TierKey } from "@/lib/types";

export async function listCards() {
  return withLevel(1, async () => must(await db().from("member_cards").select("*").order("created_at", { ascending: false })) as MemberCard[]);
}

export async function createCard(input: { holder: string; phone: string; tier: TierKey; score: number; payment: Payment; note: string }) {
  return withLevel(1, async (me) =>
    must(
      await db().rpc("create_member_card", {
        p_employee: me.id,
        p_holder: input.holder,
        p_phone: input.phone,
        p_tier: input.tier,
        p_score: input.score,
        p_payment: input.payment,
        p_note: input.note,
      }),
    ) as string,
  );
}

export async function renewCard(id: string, payment: Payment) {
  return withLevel(1, async (me) => must(await db().rpc("renew_member_card", { p_employee: me.id, p_id: id, p_payment: payment })) as string);
}

export async function setCardStatus(id: string, status: "active" | "suspendue") {
  return withLevel(1, async () => {
    if (status !== "active" && status !== "suspendue") throw new Error("Statut invalide");
    must(await db().from("member_cards").update({ status }).eq("id", id));
    return null;
  });
}
