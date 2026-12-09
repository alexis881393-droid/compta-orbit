"use server";

import { revalidatePath } from "next/cache";
import { must, withLevel } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import type { Grade, MemberTier, Product } from "@/lib/types";

const done = () => revalidatePath("/", "layout");

export async function saveProduct(id: string | undefined, p: Omit<Product, "id">) {
  return withLevel(3, async () => {
    const payload = { ...p, description: p.description || null, image_url: p.image_url || null };
    if (id) must(await db().from("products").update(payload).eq("id", id));
    else must(await db().from("products").insert(payload));
    done();
    return null;
  });
}

export async function patchProduct(id: string, patch: Partial<Pick<Product, "price" | "active">>) {
  return withLevel(3, async () => {
    must(await db().from("products").update(patch).eq("id", id));
    done();
    return null;
  });
}

export async function deleteProduct(id: string) {
  return withLevel(3, async () => {
    must(await db().from("products").delete().eq("id", id));
    done();
    return null;
  });
}

export async function saveGrade(id: string | undefined, g: Omit<Grade, "id">) {
  return withLevel(3, async () => {
    const payload = { name: g.name.trim(), level: g.level, commission_pct: g.commission_pct, base_salary: g.base_salary, sort: g.sort };
    if (id) must(await db().from("grades").update(payload).eq("id", id));
    else must(await db().from("grades").insert(payload));
    done();
    return null;
  });
}

export async function deleteGrade(id: string) {
  return withLevel(3, async () => {
    must(await db().from("grades").delete().eq("id", id));
    done();
    return null;
  });
}

export async function saveTier(t: MemberTier) {
  return withLevel(3, async () => {
    const { tier, ...rest } = t;
    must(await db().from("member_tiers").update({ ...rest, perks: rest.perks.map((s) => s.trim()).filter(Boolean) }).eq("tier", tier));
    done();
    return null;
  });
}
