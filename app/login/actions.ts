"use server";

import { db } from "@/lib/supabase/admin";
import { getMe } from "@/lib/auth";
import { needsSetup } from "@/lib/bootstrap";
import { hashPassword, setSession, verifyPassword } from "@/lib/session";

const USERNAME = /^[a-z0-9._-]{2,32}$/;

export type LoginState = { error: string | null; token: string | null };
const no = (error: string): LoginState => ({ error, token: null });

export async function login(_: LoginState, form: FormData): Promise<LoginState> {
  const username = String(form.get("username") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!username || !password) return no("Pseudo et mot de passe requis.");

  const { data, error } = await db()
    .from("profiles")
    .select("id, password_hash, active, grade_id")
    .eq("username", username)
    .maybeSingle();
  if (error) return no("Base de données injoignable.");
  if (!data || !verifyPassword(password, data.password_hash)) return no("Pseudo ou mot de passe incorrect.");
  if (!data.active && !data.grade_id) return no("Votre compte est en attente d'activation par la Direction.");
  if (!data.active) return no("Votre accès a été coupé. Contactez la Direction.");
  if (!data.grade_id) return no("Ce compte n'a pas encore de grade. Contactez la Direction.");

  // Le navigateur garde aussi le jeton : en jeu, le cookie peut être bloqué
  return { error: null, token: await setSession(data.id) };
}

/** Le jeton gardé dans le navigateur (envoyé en en-tête) ouvre-t-il encore une session valide ? */
export async function checkSession(): Promise<boolean> {
  const me = await getMe();
  return !!me && me.level >= 1;
}

export type SignupState = { error: string | null; done: boolean };

/** Inscription d'un employé : le compte reste inactif et sans grade jusqu'à son activation. */
export async function signup(_: SignupState, form: FormData): Promise<SignupState> {
  const username = String(form.get("username") ?? "").trim().toLowerCase();
  const fullName = String(form.get("full_name") ?? "").trim().slice(0, 80);
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  const fail = (error: string) => ({ error, done: false });
  if (await needsSetup()) return fail("Aucun compte Direction : passez par la page de première installation.");
  if (!fullName) return fail("Nom RP requis.");
  if (!USERNAME.test(username)) return fail("Pseudo : 2 à 32 caractères, minuscules, chiffres, point ou tiret.");
  if (password.length < 4) return fail("Mot de passe : 4 caractères minimum.");
  if (password !== confirm) return fail("Les deux mots de passe ne correspondent pas.");
  const { error } = await db()
    .from("profiles")
    .insert({ username, full_name: fullName, password_hash: hashPassword(password), active: false, grade_id: null, social_score: 0 });
  if (error) return fail(error.code === "23505" ? "Ce pseudo est déjà pris." : "Base de données injoignable.");
  return { error: null, done: true };
}
