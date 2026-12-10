"use server";

import { revalidatePath } from "next/cache";
import { must, withPerm } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import type { Grade, MemberTier, Product } from "@/lib/types";
import { DEFAULT_PERMS, PERMISSIONS } from "@/lib/permissions";

const done = () => revalidatePath("/", "layout");

export async function saveProduct(id: string | undefined, p: Omit<Product, "id">) {
  return withPerm("reglages_carte", async () => {
    const payload = { ...p, description: p.description || null, image_url: p.image_url || null };
    if (id) must(await db().from("products").update(payload).eq("id", id));
    else must(await db().from("products").insert(payload));
    done();
    return null;
  });
}

export async function patchProduct(id: string, patch: Partial<Pick<Product, "price" | "active">>) {
  return withPerm("reglages_carte", async () => {
    must(await db().from("products").update(patch).eq("id", id));
    done();
    return null;
  });
}

export async function deleteProduct(id: string) {
  return withPerm("reglages_carte", async () => {
    must(await db().from("products").delete().eq("id", id));
    done();
    return null;
  });
}

async function isAdminGrade(id: string) {
  const { data } = await db().from("grades").select("is_admin").eq("id", id).maybeSingle();
  return !!(data as { is_admin?: boolean } | null)?.is_admin;
}

export async function saveGrade(id: string | undefined, g: Omit<Grade, "id">) {
  return withPerm("reglages_grades", async (me) => {
    const payload = { name: g.name.trim(), level: g.level, commission_pct: g.commission_pct, base_salary: g.base_salary, sort: g.sort };
    if (id && (await isAdminGrade(id))) {
      if (!me.isAdmin) throw new Error("Seul un admin peut modifier le grade Admin.");
      payload.level = 3; // le grade Admin garde tous les accès
    }
    if (id) must(await db().from("grades").update(payload).eq("id", id));
    else must(await db().from("grades").insert({ ...payload, permissions: DEFAULT_PERMS }));
    done();
    return null;
  });
}

/** Enregistre les droits cochés d'un grade (le grade Admin a toujours tous les droits). */
export async function setGradePerms(id: string, perms: string[]) {
  return withPerm("reglages_grades", async () => {
    if (await isAdminGrade(id)) throw new Error("Le grade Admin a toujours tous les droits.");
    const known = new Set<string>(PERMISSIONS.map((p) => p.key));
    const clean = [...new Set(perms)].filter((p) => known.has(p));
    must(await db().from("grades").update({ permissions: clean }).eq("id", id));
    revalidatePath("/", "layout");
    return clean;
  });
}

export async function deleteGrade(id: string) {
  return withPerm("reglages_grades", async () => {
    if (await isAdminGrade(id)) throw new Error("Le grade Admin ne peut pas être supprimé.");
    must(await db().from("grades").delete().eq("id", id));
    done();
    return null;
  });
}

export async function saveTier(t: MemberTier) {
  return withPerm("reglages_cartes", async () => {
    const { tier, ...rest } = t;
    const included = (rest.included ?? [])
      .filter((i) => typeof i.product_id === "string" && i.product_id)
      .map((i) => ({ product_id: i.product_id, qty: Math.max(1, Math.round(Number(i.qty) || 1)) }));
    must(await db().from("member_tiers").update({ ...rest, included, perks: rest.perks.map((s) => s.trim()).filter(Boolean) }).eq("tier", tier));
    done();
    return null;
  });
}
