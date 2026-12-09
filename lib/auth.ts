import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { db } from "@/lib/supabase/admin";
import { readSession } from "@/lib/session";
import { errMsg } from "@/lib/format";
import type { Grade, Me } from "@/lib/types";
import { can, homePath, type Perm } from "@/lib/permissions";

export const getMe = cache(async (): Promise<Me | null> => {
  const id = await readSession();
  if (!id) return null;
  const { data } = await db()
    .from("profiles")
    .select("id, username, full_name, active, grade:grades(*)")
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  const grade = (Array.isArray(data.grade) ? data.grade[0] : data.grade) as Grade | null;
  return {
    id: data.id,
    username: data.username,
    full_name: data.full_name,
    grade,
    level: data.active && grade ? 1 : 0,
    isAdmin: !!data.active && !!grade?.is_admin,
    perms: grade?.permissions ?? [],
  };
});

/** Pour les pages : redirige si pas connecté ou si le grade n'a pas le droit demandé. */
export async function requirePerm(perm: Perm) {
  const me = await getMe();
  if (!me) redirect("/auth/signout");
  if (me.level < 1) redirect("/auth/signout?inactif=1");
  if (!can(me, perm)) redirect(homePath(me) ?? "/auth/signout?inactif=1");
  return me;
}

export type R<T> = { ok: true; data: T } | { ok: false; error: string };

/** Pour les Server Actions : vérifie la session et le droit, renvoie { ok, data } ou { ok: false, error }. */
export async function withPerm<T>(perm: Perm, fn: (me: Me) => Promise<T>): Promise<R<T>> {
  try {
    const me = await getMe();
    if (!me || me.level < 1) return { ok: false, error: "Session expirée : reconnectez-vous." };
    if (!can(me, perm)) return { ok: false, error: "Votre grade n'a pas accès à cette action." };
    return { ok: true, data: await fn(me) };
  } catch (e) {
    return { ok: false, error: errMsg(e) };
  }
}

/** Déballe une réponse Supabase et lève l'erreur éventuelle. */
export function must<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw res.error;
  return res.data as T;
}
