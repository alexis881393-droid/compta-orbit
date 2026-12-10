"use server";

import { must, withPerm } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import type { Payment, Reservation, ResaStatus } from "@/lib/types";

const STATUSES: ResaStatus[] = ["en_attente", "confirmee", "facturee", "arrivee", "terminee", "annulee"];

export async function listReservations(gteIso: string, ltIso: string) {
  return withPerm("reservations", async () =>
    must(await db().from("reservations").select("*").gte("starts_at", gteIso).lt("starts_at", ltIso).order("starts_at")) as Reservation[],
  );
}

/** Demandes à traiter (tablette publique ou saisies « demande »), à venir. */
export async function listRequests() {
  return withPerm("reservations", async () =>
    must(
      await db()
        .from("reservations")
        .select("*")
        .eq("status", "en_attente")
        .gte("starts_at", new Date(Date.now() - 12 * 3600e3).toISOString())
        .order("starts_at")
        .limit(100),
    ) as Reservation[],
  );
}

export async function saveReservation(
  id: string | undefined,
  payload: {
    product_id: string;
    space: string;
    customer_name: string;
    phone: string | null;
    starts_at: string;
    duration_min: number;
    guests: number;
    price: number;
    status: ResaStatus;
    note: string | null;
  },
) {
  return withPerm("reservations_creer", async (me) => {
    if (!STATUSES.includes(payload.status)) throw new Error("Statut invalide");
    const sb = db();
    if (id) must(await sb.from("reservations").update(payload).eq("id", id));
    else must(await sb.from("reservations").insert({ ...payload, employee_id: me.id }));
    return null;
  });
}

export async function setReservationStatus(id: string, status: ResaStatus) {
  return withPerm("reservations_statut", async () => {
    if (!STATUSES.includes(status)) throw new Error("Statut invalide");
    must(await db().from("reservations").update({ status }).eq("id", id));
    return null;
  });
}

export async function settleReservation(id: string, payment: Payment) {
  return withPerm("reservations_encaisser", async (me) => must(await db().rpc("settle_reservation", { p_employee: me.id, p_id: id, p_payment: payment })) as string);
}

export async function deleteReservation(id: string) {
  return withPerm("reservations_supprimer", async () => {
    must(await db().from("reservations").delete().eq("id", id));
    return null;
  });
}
