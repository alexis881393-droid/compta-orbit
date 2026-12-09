import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { db } from "@/lib/supabase/admin";
import { readSession } from "@/lib/session";
import { errMsg } from "@/lib/format";
import type { Grade, Me } from "@/lib/types";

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
    level: data.active ? (grade?.level ?? 0) : 0,
    isAdmin: !!data.active && !!grade?.is_admin,
  };
});

/** Pour les pages : redirige si pas connecté ou niveau insuffisant. */
export async function requireLevel(min: number) {
  const me = await getMe();
  if (!me) redirect("/auth/signout");
  if (me.level < min) redirect(me.level >= 1 ? "/caisse" : "/auth/signout?inactif=1");
  return me;
}

export type R<T> = { ok: true; data: T } | { ok: false; error: string };

/** Pour les Server Actions : vérifie la session et le niveau, renvoie { ok, data } ou { ok: false, error }. */
export async function withLevel<T>(min: number, fn: (me: Me) => Promise<T>): Promise<R<T>> {
  try {
    const me = await getMe();
    if (!me || me.level < 1) return { ok: false, error: "Session expirée : reconnectez-vous." };
    if (me.level < min) return { ok: false, error: "Accès refusé pour votre grade." };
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
