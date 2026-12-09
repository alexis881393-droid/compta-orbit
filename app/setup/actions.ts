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
  // Le premier compte reçoit le grade Admin (créé s'il n'existe pas encore)
  let { data: grade } = await sb.from("grades").select("id").eq("is_admin", true).maybeSingle();
  if (!grade) {
    const ins = await sb.from("grades").insert({ name: "Admin", level: 3, is_admin: true, sort: 0 }).select("id").single();
    if (ins.error) return "Grade Admin introuvable : exécutez d'abord les scripts SQL (dont 06_admin.sql).";
    grade = ins.data;
  }

  const { data, error } = await sb
    .from("profiles")
    .insert({ username, full_name: fullName, password_hash: hashPassword(password), grade_id: grade.id })
    .select("id")
    .single();
  if (error) return error.message;

  await setSession(data.id);
  redirect("/caisse");
}
