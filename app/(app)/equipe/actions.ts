"use server";

import { revalidatePath } from "next/cache";
import { getMe } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { usernameToEmail } from "@/lib/env";

type Result = { ok: true } | { ok: false; error: string };

async function assertDirection() {
  const me = await getMe();
  if (!me || me.level < 3) throw new Error("Réservé à la Direction.");
  return me;
}

const USERNAME = /^[a-z0-9._-]{3,32}$/;

export async function createEmployee(input: {
  username: string;
  full_name: string;
  phone?: string;
  grade_id: string;
  password: string;
}): Promise<Result> {
  try {
    await assertDirection();
    const username = input.username.trim().toLowerCase();
    if (!USERNAME.test(username)) return { ok: false, error: "Identifiant : 3 à 32 caractères, lettres minuscules, chiffres, point, tiret." };
    if (input.password.length < 8) return { ok: false, error: "Le mot de passe doit faire au moins 8 caractères." };
    if (!input.full_name.trim()) return { ok: false, error: "Nom requis." };

    const admin = createAdminClient();
    const { error } = await admin.auth.admin.createUser({
      email: usernameToEmail(username),
      password: input.password,
      email_confirm: true,
      user_metadata: { username, full_name: input.full_name.trim(), phone: input.phone?.trim() ?? "" },
      app_metadata: { grade_id: input.grade_id },
    });
    if (error) {
      return { ok: false, error: /already|exists|registered/i.test(error.message) ? "Cet identifiant est déjà pris." : error.message };
    }
    revalidatePath("/equipe");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Erreur" };
  }
}

export async function updateEmployee(input: {
  id: string;
  full_name: string;
  phone: string | null;
  grade_id: string | null;
  active: boolean;
}): Promise<Result> {
  try {
    const me = await assertDirection();
    if (input.id === me.id && !input.active) return { ok: false, error: "Vous ne pouvez pas désactiver votre propre compte." };
    const supabase = await createClient();
    const { error } = await supabase
      .from("profiles")
      .update({ full_name: input.full_name.trim(), phone: input.phone?.trim() || null, grade_id: input.grade_id, active: input.active })
      .eq("id", input.id);
    if (error) return { ok: false, error: error.message };

    // Bloque aussi la connexion d'un compte désactivé
    const admin = createAdminClient();
    await admin.auth.admin.updateUserById(input.id, { ban_duration: input.active ? "none" : "876000h" });

    revalidatePath("/equipe");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Erreur" };
  }
}

export async function resetPassword(id: string, password: string): Promise<Result> {
  try {
    await assertDirection();
    if (password.length < 8) return { ok: false, error: "Le mot de passe doit faire au moins 8 caractères." };
    const { error } = await createAdminClient().auth.admin.updateUserById(id, { password });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Erreur" };
  }
}
