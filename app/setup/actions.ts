"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/supabase/admin";
import { needsSetup } from "@/lib/bootstrap";
import { hashPassword, setSession } from "@/lib/session";

const USERNAME = /^[a-z0-9._-]{2,32}$/;

export async function createFirstDirector(_: string | null, form: FormData): Promise<string | null> {
  if (!(await needsSetup())) return "Le compte Direction existe déjà. Connectez-vous.";

  const username = String(form.get("username") ?? "").trim().toLowerCase();
  const fullName = String(form.get("full_name") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!USERNAME.test(username)) return "Pseudo : lettres minuscules, chiffres, point ou tiret.";
  if (!fullName) return "Nom RP requis.";
  if (!password) return "Mot de passe requis.";

  const sb = db();
  const { data: grade } = await sb.from("grades").select("id").order("level", { ascending: false }).order("sort", { ascending: false }).limit(1).maybeSingle();
  if (!grade) return "Aucun grade trouvé : exécutez d'abord 02_seed.sql.";

  const { data, error } = await sb
    .from("profiles")
    .insert({ username, full_name: fullName, password_hash: hashPassword(password), grade_id: grade.id })
    .select("id")
    .single();
  if (error) return error.message;

  await setSession(data.id);
  redirect("/caisse");
}
