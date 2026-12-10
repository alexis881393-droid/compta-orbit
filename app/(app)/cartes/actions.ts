"use server";

import { must, withPerm } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import type { CardRequest, Client, MemberCard, Payment, TierKey } from "@/lib/types";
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

// ---------------------------------------------------------------
// Demandes d'abonnement venues de la tablette publique
// ---------------------------------------------------------------
export async function listCardRequests() {
  return withPerm("cartes", async () =>
    must(
      await db()
        .from("card_requests")
        .select("*, client:clients(full_name, phone)")
        .in("status", ["demande", "acceptee"])
        .order("created_at"),
    ) as CardRequest[],
  );
}

export async function answerCardRequest(id: string, status: "acceptee" | "refusee") {
  return withPerm("cartes_creer", async (me) => {
    if (status !== "acceptee" && status !== "refusee") throw new Error("Statut invalide");
    must(
      await db()
        .from("card_requests")
        .update({ status, handled_by: me.id, updated_at: new Date().toISOString() })
        .eq("id", id)
        .in("status", ["demande", "acceptee"]),
    );
    return null;
  });
}

/** Après règlement du premier mois : crée la carte au nom du client et la relie à son compte. */
export async function activateCardRequest(id: string, score: number) {
  return withPerm("cartes_creer", async (me) => {
    const sb = db();
    const req = must(await sb.from("card_requests").select("*, client:clients(full_name, phone)").eq("id", id).single()) as CardRequest;
    if (req.status !== "acceptee") throw new Error("Acceptez d'abord la demande.");
    const client = Array.isArray(req.client) ? req.client[0] : req.client;
    if (!client) throw new Error("Compte client introuvable.");
    const s = Math.max(0, Math.round(Number(score) || 0));
    if (!can(me, "cartes_direction")) {
      const { data: t } = await sb.from("member_tiers").select("min_score").eq("tier", req.tier).maybeSingle();
      const min = Number((t as { min_score?: number } | null)?.min_score ?? 0);
      if (s < min) throw new Error(`Score social insuffisant : ${min} SC minimum.`);
    }
    const cardId = must(
      await sb.rpc("create_member_card", {
        p_employee: me.id,
        p_holder: client.full_name,
        p_phone: client.phone,
        p_tier: req.tier,
        p_score: s,
        p_payment: "especes",
        p_note: "Demande depuis la tablette",
      }),
    ) as string;
    must(await sb.from("member_cards").update({ client_id: req.client_id }).eq("id", cardId));
    must(await sb.from("card_requests").update({ status: "activee", card_id: cardId, handled_by: me.id, updated_at: new Date().toISOString() }).eq("id", id));
    return cardId;
  });
}

// ---------------------------------------------------------------
// Lien carte ↔ compte de la tablette publique
// ---------------------------------------------------------------
export async function listClients() {
  return withPerm("cartes", async () =>
    must(await db().from("clients").select("id, full_name, phone, created_at").order("full_name")) as Client[],
  );
}

/** Relie une carte déjà payée au compte tablette d'un client (null = délier). */
export async function linkCardClient(cardId: string, clientId: string | null) {
  return withPerm("cartes_creer", async () => {
    const sb = db();
    if (clientId) {
      const today = new Date().toISOString().slice(0, 10);
      const { data: other } = await sb
        .from("member_cards")
        .select("number")
        .eq("client_id", clientId)
        .eq("status", "active")
        .gte("expires_at", today)
        .neq("id", cardId)
        .maybeSingle();
      if (other) throw new Error(`Ce compte est déjà relié à la carte active ${other.number}.`);
    }
    must(await sb.from("member_cards").update({ client_id: clientId }).eq("id", cardId));
    return null;
  });
}
