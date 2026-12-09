"use server";

import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { needsSetup } from "@/lib/bootstrap";
import { toAuthPassword, usernameToEmail } from "@/lib/env";

const USERNAME = /^[a-z0-9._-]{3,32}$/;

export async function createFirstDirector(_: string | null, form: FormData): Promise<string | null> {
  if (!(await needsSetup())) return "Le compte Direction existe déjà. Connectez-vous.";

  const username = String(form.get("username") ?? "").trim().toLowerCase();
  const fullName = String(form.get("full_name") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!USERNAME.test(username)) return "Pseudo : 3 à 32 caractères, lettres minuscules, chiffres, point, tiret.";
  if (!fullName) return "Nom RP requis.";
  if (!password) return "Mot de passe requis.";

  // Le trigger donne automatiquement le grade Direction au tout premier compte.
  const { error } = await createAdminClient().auth.admin.createUser({
    email: usernameToEmail(username),
    password: toAuthPassword(password),
    email_confirm: true,
    user_metadata: { username, full_name: fullName },
  });
  if (error) return error.message;

  const supabase = await createClient();
  await supabase.auth.signInWithPassword({ email: usernameToEmail(username), password: toAuthPassword(password) });
  redirect("/caisse");
}
