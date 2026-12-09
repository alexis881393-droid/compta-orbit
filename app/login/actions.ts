"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/supabase/admin";
import { setSession, verifyPassword } from "@/lib/session";

export async function login(_: string | null, form: FormData): Promise<string | null> {
  const username = String(form.get("username") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!username || !password) return "Pseudo et mot de passe requis.";

  const { data, error } = await db()
    .from("profiles")
    .select("id, password_hash, active, grade_id")
    .eq("username", username)
    .maybeSingle();
  if (error) return "Base de données injoignable.";
  if (!data || !verifyPassword(password, data.password_hash)) return "Pseudo ou mot de passe incorrect.";
  if (!data.active || !data.grade_id) return "Ce compte est désactivé ou n'a pas de grade. Contactez la Direction.";

  await setSession(data.id);
  redirect("/caisse");
}
