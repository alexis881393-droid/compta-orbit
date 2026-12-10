"use server";

import { randomUUID } from "node:crypto";
import { must, withPerm } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import { can } from "@/lib/permissions";
import { normalizeKind } from "@/lib/tablette-rules";

const BUCKET = "flyers";
export type Presence = "present" | "peut_etre" | "absent";

export type CalEvent = {
  id: string;
  title: string;
  description: string | null;
  event_date: string;
  start_time: string | null;
  kind?: "club" | "rooftop" | "autre";
  image_url: string | null;
  created_by: string | null;
  attendance: { employee_id: string; status: Presence }[];
};

export type CalResa = {
  id: string;
  space: string;
  customer_name: string;
  starts_at: string;
  duration_min: number;
  guests: number;
  status: string;
  price: number;
  sale_id: string | null;
  category: string | null;
};

const publicUrl = (path: string | null) => (path ? db().storage.from(BUCKET).getPublicUrl(path).data.publicUrl : null);

/** Réservations (bornes ISO) + soirées (bornes date) d'une grille de calendrier. */
export async function calendarData(r: { gteIso: string; ltIso: string; from: string; to: string }) {
  return withPerm("calendrier", async (me) => {
    const sb = db();
    const seeResas = can(me, "calendrier_reservations");
    const seeAll = can(me, "calendrier_presences");
    const [resas, events] = await Promise.all([
      seeResas
        ? sb
        .from("reservations")
        .select("id, space, customer_name, starts_at, duration_min, guests, status, price, sale_id, product:products(category)")
        .gte("starts_at", r.gteIso)
        .lt("starts_at", r.ltIso)
        .neq("status", "annulee")
        .order("starts_at")
        : null,
      sb
        .from("events")
        .select("id, title, description, event_date, start_time, kind, image_path, created_by, attendance:event_attendance(employee_id, status)")
        .gte("event_date", r.from)
        .lte("event_date", r.to)
        .order("start_time"),
    ]);
    type ResaRow = Omit<CalResa, "category"> & { product: { category: string } | { category: string }[] | null };
    type EventRow = Omit<CalEvent, "image_url"> & { image_path: string | null };
    return {
      reservations: (resas ? (must(resas) as ResaRow[]) : []).map(({ product, ...x }) => ({
        ...x,
        category: (Array.isArray(product) ? product[0]?.category : product?.category) ?? null,
      })) as CalResa[],
      events: (must(events) as EventRow[]).map(({ image_path, ...e }) => ({
        ...e,
        // Sans le droit « voir les présences », chacun ne reçoit que sa propre réponse
        attendance: seeAll ? e.attendance : e.attendance.filter((a) => a.employee_id === me.id),
        image_url: publicUrl(image_path),
      })) as CalEvent[],
    };
  });
}

async function ensureBucket() {
  const sb = db();
  const { data } = await sb.storage.getBucket(BUCKET);
  if (!data) await sb.storage.createBucket(BUCKET, { public: true, fileSizeLimit: 5 * 1024 * 1024 });
}

/** Création / modification d'une soirée. FormData : id?, title, description, event_date, start_time, image (File)?, remove_image? */
export async function saveEvent(form: FormData) {
  return withPerm("calendrier_gerer", async (me) => {
    const id = String(form.get("id") ?? "") || null;
    const title = String(form.get("title") ?? "").trim();
    const event_date = String(form.get("event_date") ?? "");
    if (!title) throw new Error("Titre requis.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(event_date)) throw new Error("Date invalide.");
    const payload: Record<string, unknown> = {
      title,
      description: String(form.get("description") ?? "").trim() || null,
      event_date,
      start_time: String(form.get("start_time") ?? "") || null,
      kind: normalizeKind(form.get("kind")),
    };

    const sb = db();
    const previous = id ? (must(await sb.from("events").select("image_path").eq("id", id).single()) as { image_path: string | null }).image_path : null;

    const image = form.get("image");
    if (image instanceof File && image.size > 0) {
      if (!image.type.startsWith("image/")) throw new Error("Le fichier doit être une image.");
      if (image.size > 5 * 1024 * 1024) throw new Error("Image trop lourde (5 Mo maximum).");
      await ensureBucket();
      const path = `${event_date}/${randomUUID()}.jpg`;
      const { error } = await sb.storage.from(BUCKET).upload(path, image, { contentType: image.type, upsert: false });
      if (error) throw error;
      payload.image_path = path;
    } else if (form.get("remove_image") === "1") {
      payload.image_path = null;
    }

    if (id) must(await sb.from("events").update(payload).eq("id", id));
    else must(await sb.from("events").insert({ ...payload, created_by: me.id }));

    // Ancien flyer remplacé ou retiré : on le retire du stockage
    if (previous && "image_path" in payload && payload.image_path !== previous) {
      await sb.storage.from(BUCKET).remove([previous]);
    }
    return null;
  });
}

export async function deleteEvent(id: string) {
  return withPerm("calendrier_gerer", async () => {
    const sb = db();
    const row = must(await sb.from("events").select("image_path").eq("id", id).single()) as { image_path: string | null };
    must(await sb.from("events").delete().eq("id", id));
    if (row.image_path) await sb.storage.from(BUCKET).remove([row.image_path]);
    return null;
  });
}

/** Présence de l'employé connecté. status null = retirer sa réponse. */
export async function setPresence(eventId: string, status: Presence | null) {
  return withPerm("calendrier", async (me) => {
    const sb = db();
    if (status === null) {
      must(await sb.from("event_attendance").delete().eq("event_id", eventId).eq("employee_id", me.id));
    } else {
      if (!["present", "peut_etre", "absent"].includes(status)) throw new Error("Statut invalide");
      must(
        await sb
          .from("event_attendance")
          .upsert({ event_id: eventId, employee_id: me.id, status, updated_at: new Date().toISOString() }, { onConflict: "event_id,employee_id" }),
      );
    }
    return null;
  });
}
