import "server-only";
import { cache } from "react";
import { db } from "@/lib/supabase/admin";
import { readClientSession } from "@/lib/session";
import { RESERVABLE } from "@/lib/catalog";
import type { Client, MemberCard, MemberTier, Product, TierIncluded } from "@/lib/types";

/** Tablette publique : règles de réservation et données côté serveur. */

const FLYERS = "flyers";

export type PublicEvent = {
  id: string;
  title: string;
  description: string | null;
  event_date: string;
  start_time: string | null;
  kind: "club" | "autre";
  image_url: string | null;
};

/** Créneau déjà pris (sans nom de client : la tablette est publique). */
export type Taken = { product_id: string | null; starts_at: string; duration_min: number };

/** Carte active d'un client + ce qu'il lui reste de compris ce mois-ci. */
export type ClientCard = {
  card: MemberCard;
  tier: MemberTier;
  cycleStart: string;
  /** product_id -> quantité restante (unités, ou minutes pour une salle à la minute) */
  remaining: Record<string, number>;
};

/** Une soirée club dure toute la nuit : l'espace VIP est réservé pour la soirée entière. */
export const VIP_NIGHT_MIN = 300;
/** Une privatisation bloque l'espace pour la journée. */
export const PRIVATE_DAY_MIN = 360;

export const getClient = cache(async (): Promise<Client | null> => {
  const id = await readClientSession();
  if (!id) return null;
  const { data } = await db().from("clients").select("id, full_name, phone, created_at").eq("id", id).maybeSingle();
  return (data as Client | null) ?? null;
});

const flyerUrl = (path: string | null) => (path ? db().storage.from(FLYERS).getPublicUrl(path).data.publicUrl : null);

export async function publicEvents(from: string, to?: string): Promise<PublicEvent[]> {
  let q = db().from("events").select("id, title, description, event_date, start_time, kind, image_path").gte("event_date", from);
  if (to) q = q.lte("event_date", to);
  const { data, error } = await q.order("event_date").order("start_time").limit(120);
  if (error) throw error;
  return (data ?? []).map(({ image_path, kind, ...e }) => ({ ...e, kind: kind === "autre" ? "autre" : "club", image_url: flyerUrl(image_path) })) as PublicEvent[];
}

export async function reservableProducts(): Promise<Product[]> {
  const { data, error } = await db().from("products").select("*").in("category", RESERVABLE).eq("active", true).order("category").order("sort");
  if (error) throw error;
  return (data ?? []) as Product[];
}

export async function tiersList(): Promise<MemberTier[]> {
  const { data, error } = await db().from("member_tiers").select("*").order("sort");
  if (error) throw error;
  return (data ?? []) as MemberTier[];
}

/** Réservations non annulées autour d'un jour (veille et lendemain inclus pour les nuits à cheval). */
export async function takenAround(day: string): Promise<Taken[]> {
  const d = new Date(`${day}T12:00:00Z`).getTime();
  const { data, error } = await db()
    .from("reservations")
    .select("product_id, starts_at, duration_min")
    .neq("status", "annulee")
    .gte("starts_at", new Date(d - 48 * 3600e3).toISOString())
    .lt("starts_at", new Date(d + 48 * 3600e3).toISOString());
  if (error) throw error;
  return (data ?? []) as Taken[];
}

/** Date de la soirée en cours : une soirée continue après minuit. */
export const tonight = () => new Date(Date.now() - 8 * 3600e3).toISOString().slice(0, 10);

const ymd = (d: Date) => d.toISOString().slice(0, 10);

export async function clientCard(clientId: string): Promise<ClientCard | null> {
  const sb = db();
  const today = ymd(new Date());
  const { data: card } = await sb
    .from("member_cards")
    .select("*")
    .eq("client_id", clientId)
    .eq("status", "active")
    .gte("expires_at", today)
    .order("expires_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!card) return null;
  const { data: tier } = await sb.from("member_tiers").select("*").eq("tier", card.tier).single();
  if (!tier) return null;

  // Le mois d'abonnement en cours : de (échéance − 1 mois) à l'échéance
  const end = new Date(`${card.expires_at}T00:00:00Z`);
  const start = new Date(end);
  start.setUTCMonth(start.getUTCMonth() - 1);
  const cycleStart = start.toISOString();

  const { data: used } = await sb
    .from("reservations")
    .select("product_id, included_qty")
    .eq("card_id", card.id)
    .neq("status", "annulee")
    .gt("included_qty", 0)
    .gte("created_at", cycleStart);
  const usedBy: Record<string, number> = {};
  (used ?? []).forEach((u) => u.product_id && (usedBy[u.product_id] = (usedBy[u.product_id] ?? 0) + Number(u.included_qty)));

  const remaining: Record<string, number> = {};
  ((tier.included ?? []) as TierIncluded[]).forEach((i) => {
    remaining[i.product_id] = Math.max(0, (remaining[i.product_id] ?? 0) + Number(i.qty) - (usedBy[i.product_id] ?? 0));
  });
  return { card: card as MemberCard, tier: tier as MemberTier, cycleStart, remaining };
}

/** Ce qu'on peut réserver un jour donné, selon les soirées prévues. */
export function allowedCategories(events: Pick<PublicEvent, "kind">[]) {
  const club = events.some((e) => e.kind === "club");
  return {
    vip: club, // espaces VIP : uniquement les soirs de soirée boîte de nuit
    salle: true, // salles à thème : tous les jours
    privatisation: !club, // devis rooftop / club : seulement quand ils ne sont pas utilisés
  };
}

export const overlaps = (aStart: number, aMin: number, bStart: number, bMin: number) => aStart < bStart + bMin * 60000 && bStart < aStart + aMin * 60000;
