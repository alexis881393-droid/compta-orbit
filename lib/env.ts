export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";

export const SUPABASE_PUBLIC_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  "";

export const LOGIN_DOMAIN = process.env.NEXT_PUBLIC_LOGIN_DOMAIN || "orbit.local";

/** Un identifiant employé devient un email technique : "jdoe" -> "jdoe@orbit.local". */
export function usernameToEmail(username: string) {
  const u = username.trim().toLowerCase();
  return u.includes("@") ? u : `${u}@${LOGIN_DOMAIN}`;
}

/**
 * Supabase impose 6 caractères minimum : on préfixe le mot de passe choisi
 * pour accepter n'importe quel mot de passe (1 caractère minimum).
 * À utiliser partout où un mot de passe part vers Supabase.
 */
export function toAuthPassword(password: string) {
  return `orbit::${password}`;
}
