"use server";

import { revalidatePath } from "next/cache";
import { must, withPerm, type R } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import { hashPassword } from "@/lib/session";

const USERNAME = /^[a-z0-9._-]{2,32}$/;
const score = (n: number) => Math.max(0, Math.round(Number(n) || 0));
const ADMIN_ONLY = "Seul un admin peut donner, retirer ou modifier le grade Admin.";

async function gradeIsAdmin(gradeId: string | null | undefined) {
  if (!gradeId) return false;
  const { data } = await db().from("grades").select("is_admin").eq("id", gradeId).maybeSingle();
  return !!(data as { is_admin?: boolean } | null)?.is_admin;
}

async function profileIsAdmin(id: string) {
  const { data } = await db().from("profiles").select("grade_id").eq("id", id).maybeSingle();
  return gradeIsAdmin((data as { grade_id: string | null } | null)?.grade_id);
}

export async function createEmployee(input: {
  username: string;
  full_name: string;
  grade_id: string;
  password: string;
  social_score: number;
}): Promise<R<null>> {
  return withPerm("equipe_creer", async (me) => {
    if (!me.isAdmin && (await gradeIsAdmin(input.grade_id))) throw new Error(ADMIN_ONLY);
    const username = input.username.trim().toLowerCase();
    if (!USERNAME.test(username)) throw new Error("Pseudo : lettres minuscules, chiffres, point ou tiret.");
    if (!input.full_name.trim()) throw new Error("Nom RP requis.");
    if (!input.password) throw new Error("Mot de passe requis.");
    const { error } = await db()
      .from("profiles")
      .insert({ username, full_name: input.full_name.trim(), grade_id: input.grade_id || null, social_score: score(input.social_score), password_hash: hashPassword(input.password) });
    if (error) throw new Error(error.code === "23505" ? "Ce pseudo est déjà pris." : error.message);
    revalidatePath("/equipe");
    return null;
  });
}

export async function updateEmployee(input: {
  id: string;
  full_name: string;
  grade_id: string | null;
  social_score: number;
}): Promise<R<null>> {
  return withPerm("equipe_modifier", async (me) => {
    if (input.id === me.id && !input.grade_id) throw new Error("Vous ne pouvez pas retirer votre propre grade.");
    if (!me.isAdmin && ((await profileIsAdmin(input.id)) || (await gradeIsAdmin(input.grade_id)))) throw new Error(ADMIN_ONLY);
    must(
      await db()
        .from("profiles")
        .update({ full_name: input.full_name.trim(), grade_id: input.grade_id, social_score: score(input.social_score) })
        .eq("id", input.id),
    );
    revalidatePath("/equipe");
    return null;
  });
}

export async function resetPassword(id: string, password: string): Promise<R<null>> {
  return withPerm("equipe_mdp", async (me) => {
    if (!me.isAdmin && (await profileIsAdmin(id))) throw new Error("Seul un admin peut changer le mot de passe d'un admin.");
    if (!password) throw new Error("Mot de passe requis.");
    must(await db().from("profiles").update({ password_hash: hashPassword(password) }).eq("id", id));
    return null;
  });
}

/** Active un compte créé par un employé : lui donne un grade et ouvre l'accès. */
export async function activateEmployee(input: { id: string; grade_id: string; social_score: number }): Promise<R<null>> {
  return withPerm("equipe_acces", async (me) => {
    if (!input.grade_id) throw new Error("Choisissez un grade.");
    if (!me.isAdmin && (await gradeIsAdmin(input.grade_id))) throw new Error(ADMIN_ONLY);
    const { data } = await db().from("profiles").select("active, grade_id").eq("id", input.id).maybeSingle();
    if (!data) throw new Error("Compte introuvable.");
    if (data.active || data.grade_id) throw new Error("Ce compte a déjà été activé.");
    must(
      await db()
        .from("profiles")
        .update({ grade_id: input.grade_id, social_score: score(input.social_score), active: true, hired_at: new Date().toISOString().slice(0, 10) })
        .eq("id", input.id),
    );
    revalidatePath("/equipe");
    return null;
  });
}

/** Coupe ou rétablit l'accès d'un employé. Effet immédiat : la session est revérifiée à chaque page. */
export async function setAccess(id: string, active: boolean): Promise<R<null>> {
  return withPerm("equipe_acces", async (me) => {
    if (id === me.id) throw new Error("Vous ne pouvez pas couper votre propre accès.");
    if (!me.isAdmin && (await profileIsAdmin(id))) throw new Error(ADMIN_ONLY);
    const { data } = await db().from("profiles").select("grade_id").eq("id", id).maybeSingle();
    if (!data) throw new Error("Compte introuvable.");
    if (active && !data.grade_id) throw new Error("Donnez d'abord un grade à ce compte.");
    must(await db().from("profiles").update({ active }).eq("id", id));
    revalidatePath("/equipe");
    return null;
  });
}

/** Refuse une inscription : supprime le compte, uniquement s'il n'a jamais été activé. */
export async function rejectSignup(id: string): Promise<R<null>> {
  return withPerm("equipe_acces", async () => {
    const { data } = await db().from("profiles").select("active, grade_id").eq("id", id).maybeSingle();
    if (!data) throw new Error("Compte introuvable.");
    if (data.active || data.grade_id) throw new Error("Ce compte a déjà été activé : coupez son accès plutôt que de le supprimer.");
    const { error } = await db().from("profiles").delete().eq("id", id);
    if (error) throw new Error("Suppression impossible : coupez plutôt l'accès de ce compte.");
    revalidatePath("/equipe");
    return null;
  });
}
