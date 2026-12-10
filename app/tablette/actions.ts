"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/supabase/admin";
import { clearClientSession, hashPassword, setClientSession, verifyPassword } from "@/lib/session";
import { errMsg } from "@/lib/format";
import type { R } from "@/lib/auth";
import type { Product, Reservation, TierKey } from "@/lib/types";
import type { DayAllowed } from "@/lib/tablette-rules";
import {
  PRIVATE_DAY_MIN,
  VIP_NIGHT_MIN,
  allowedCategories,
  productAllowed,
  clientCard,
  getClient,
  overlaps,
  publicEvents,
  reservableProducts,
  takenAround,
  type PublicEvent,
  type Taken,
} from "@/lib/tablette";

async function run<T>(fn: () => Promise<T>): Promise<R<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    return { ok: false, error: errMsg(e) };
  }
}

async function needClient() {
  const c = await getClient();
  if (!c) throw new Error("Connectez-vous à votre compte pour continuer.");
  return c;
}

const cleanPhone = (s: string) => s.replace(/\s+/g, " ").trim();
const isDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

// ---------------------------------------------------------------
// Comptes clients
// ---------------------------------------------------------------
export async function signup(input: { full_name: string; phone: string; password: string }) {
  return run(async () => {
    const full_name = input.full_name.replace(/\s+/g, " ").trim();
    const phone = cleanPhone(input.phone);
    if (full_name.length < 3 || full_name.length > 60 || !full_name.includes(" ")) throw new Error("Indiquez votre prénom et votre nom.");
    if (phone.length < 3 || phone.length > 20) throw new Error("Numéro de téléphone invalide.");
    if (!input.password) throw new Error("Choisissez un mot de passe.");
    const sb = db();
    const { data: exists } = await sb.from("clients").select("id").eq("phone", phone).maybeSingle();
    if (exists) throw new Error("Un compte existe déjà avec ce numéro : connectez-vous.");
    const { data, error } = await sb.from("clients").insert({ full_name, phone, password_hash: hashPassword(input.password) }).select("id").single();
    if (error) throw error;
    return await setClientSession(data.id);
  });
}

export async function login(input: { phone: string; password: string }) {
  return run(async () => {
    const { data } = await db().from("clients").select("id, password_hash").eq("phone", cleanPhone(input.phone)).maybeSingle();
    if (!data || !verifyPassword(input.password, data.password_hash)) throw new Error("Numéro ou mot de passe incorrect.");
    return await setClientSession(data.id);
  });
}

/** Le jeton client gardé dans le navigateur est-il encore valide ? */
export async function checkClient(): Promise<boolean> {
  return !!(await getClient());
}

export async function logout() {
  await clearClientSession();
  revalidatePath("/tablette", "layout");
}

// ---------------------------------------------------------------
// Disponibilités d'un jour
// ---------------------------------------------------------------
export type DayInfo = {
  events: PublicEvent[];
  taken: Taken[];
  allowed: DayAllowed;
};

export async function dayInfo(day: string) {
  return run<DayInfo>(async () => {
    await needClient();
    if (!isDay(day)) throw new Error("Date invalide.");
    const [events, taken] = await Promise.all([publicEvents(day, day), takenAround(day)]);
    return { events, taken, allowed: allowedCategories(events) };
  });
}

export async function monthEvents(from: string, to: string) {
  return run(async () => {
    await needClient();
    if (!isDay(from) || !isDay(to)) throw new Error("Date invalide.");
    return publicEvents(from, to);
  });
}

// ---------------------------------------------------------------
// Réservation depuis la tablette (statut : demande de réservation)
// ---------------------------------------------------------------
export async function book(input: {
  product_id: string;
  day: string;
  time: string;
  /** Début calculé par la tablette dans son fuseau horaire */
  starts_at: string;
  duration_min: number;
  guests: number;
  note: string;
  useIncluded: boolean;
}) {
  return run(async () => {
    const client = await needClient();
    if (!isDay(input.day) || !/^\d{2}:\d{2}$/.test(input.time)) throw new Error("Date ou heure invalide.");
    const start = new Date(input.starts_at).getTime();
    if (!Number.isFinite(start)) throw new Error("Heure invalide.");
    // Garde-fou : le début envoyé doit bien correspondre au jour choisi
    if (Math.abs(start - new Date(`${input.day}T${input.time}:00Z`).getTime()) > 15 * 3600e3) throw new Error("Heure invalide.");
    if (start < Date.now() - 30 * 60e3) throw new Error("Ce créneau est déjà passé.");
    const guests = Math.round(Number(input.guests));
    if (!(guests >= 1 && guests <= 60)) throw new Error("Nombre de personnes invalide.");

    const products = await reservableProducts();
    const product = products.find((p) => p.id === input.product_id) as Product | undefined;
    if (!product) throw new Error("Espace introuvable.");

    const [events, taken] = await Promise.all([publicEvents(input.day, input.day), takenAround(input.day)]);
    const allowed = allowedCategories(events);
    if (product.category === "vip" && !allowed.vip) throw new Error("Les espaces VIP se réservent uniquement les soirs de soirée boîte de nuit.");
    if (product.category === "privatisation" && !productAllowed(product, allowed)) throw new Error(`${product.name} n'est pas privatisable ce jour-là : une soirée l'occupe.`);

    let duration: number;
    if (product.category === "vip") duration = VIP_NIGHT_MIN;
    else if (product.category === "privatisation") duration = PRIVATE_DAY_MIN;
    else {
      duration = Math.round(Number(input.duration_min));
      if (!(duration >= Math.max(15, product.min_qty) && duration <= 600)) throw new Error(`${product.name} : ${Math.max(15, product.min_qty)} minutes minimum.`);
    }

    if (taken.some((t) => t.product_id === product.id && overlaps(start, duration, new Date(t.starts_at).getTime(), t.duration_min))) {
      throw new Error(`${product.name} est déjà réservé sur ce créneau.`);
    }

    // Prix, et part offerte par la carte membre
    let price = product.pricing === "minute" ? Number(product.price) * duration : product.pricing === "devis" ? 0 : Number(product.price);
    let included = 0;
    let cardId: string | null = null;
    if (input.useIncluded) {
      const cc = await clientCard(client.id);
      const left = cc?.remaining[product.id] ?? 0;
      if (!cc || left <= 0) throw new Error("Cette réservation n'est plus comprise dans votre abonnement ce mois-ci.");
      cardId = cc.card.id;
      if (product.pricing === "minute") {
        included = Math.min(left, duration);
        price = Number(product.price) * (duration - included);
      } else {
        included = 1;
        price = 0;
      }
    }

    const note = [product.pricing === "devis" ? "Demande de devis" : null, input.note.trim().slice(0, 300) || null].filter(Boolean).join(" · ") || null;
    const { error } = await db()
      .from("reservations")
      .insert({
        product_id: product.id,
        space: product.name,
        customer_name: client.full_name,
        phone: client.phone,
        starts_at: new Date(start).toISOString(),
        duration_min: duration,
        guests,
        price,
        status: "en_attente",
        note,
        client_id: client.id,
        card_id: cardId,
        included_qty: included,
        source: "tablette",
      });
    if (error) throw error;
    revalidatePath("/tablette", "layout");
    return null;
  });
}

export async function cancelMyReservation(id: string) {
  return run(async () => {
    const client = await needClient();
    const { data } = await db().from("reservations").select("status, sale_id").eq("id", id).eq("client_id", client.id).maybeSingle();
    if (!data) throw new Error("Réservation introuvable.");
    if (data.sale_id || !["en_attente", "confirmee"].includes(data.status)) throw new Error("Cette réservation ne peut plus être annulée depuis la tablette.");
    const { error } = await db().from("reservations").update({ status: "annulee" }).eq("id", id).eq("client_id", client.id);
    if (error) throw error;
    revalidatePath("/tablette", "layout");
    return null;
  });
}

// ---------------------------------------------------------------
// Cartes membres : demande d'abonnement (Silver et Gold uniquement)
// ---------------------------------------------------------------
export async function requestCard(input: { tier: TierKey; social_score: number }) {
  return run(async () => {
    const client = await needClient();
    if (input.tier !== "silver" && input.tier !== "gold") throw new Error("La carte Black est attribuée par la Direction, sur invitation.");
    const score = Math.max(0, Math.round(Number(input.social_score) || 0));
    const sb = db();
    const { data: tier } = await sb.from("member_tiers").select("label, min_score").eq("tier", input.tier).single();
    if (!tier) throw new Error("Carte inconnue.");
    if (score < tier.min_score) throw new Error(`La carte ${tier.label} demande ${tier.min_score} SC minimum.`);
    if (await clientCard(client.id)) throw new Error("Vous avez déjà une carte active.");
    const { data: open } = await sb.from("card_requests").select("id").eq("client_id", client.id).in("status", ["demande", "acceptee"]).maybeSingle();
    if (open) throw new Error("Vous avez déjà une demande en cours.");
    const { error } = await sb.from("card_requests").insert({ client_id: client.id, tier: input.tier, social_score: score });
    if (error) throw error;
    revalidatePath("/tablette", "layout");
    return null;
  });
}

export async function cancelCardRequest(id: string) {
  return run(async () => {
    const client = await needClient();
    const { error } = await db().from("card_requests").delete().eq("id", id).eq("client_id", client.id).eq("status", "demande");
    if (error) throw error;
    revalidatePath("/tablette", "layout");
    return null;
  });
}

export type MyReservation = Pick<Reservation, "id" | "space" | "starts_at" | "duration_min" | "guests" | "price" | "status" | "sale_id" | "note" | "included_qty">;
