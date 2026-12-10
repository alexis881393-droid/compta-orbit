import "server-only";
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";

// Nom en « v2 » depuis le passage en SameSite=None : les anciens cookies Lax sont ignorés
export const SESSION_COOKIE = "orbit_session2";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 jours

/**
 * En jeu, le site s'ouvre dans un cadre (iframe) d'une autre origine : un cookie
 * SameSite=Lax n'y est jamais renvoyé et la session semble se perdre aussitôt.
 * En production : SameSite=None + Secure, et Partitioned (CHIPS) pour les
 * navigateurs Chromium qui bloquent les cookies tiers. En local (http) : Lax.
 */
export function cookieOpts() {
  return process.env.NODE_ENV === "production"
    ? ({ httpOnly: true, secure: true, sameSite: "none", partitioned: true, path: "/" } as const)
    : ({ httpOnly: true, secure: false, sameSite: "lax", path: "/" } as const);
}

function secret() {
  const s = process.env.SESSION_SECRET ?? process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!s) throw new Error("SESSION_SECRET manquante.");
  return s;
}

const sign = (v: string) => createHmac("sha256", secret()).update(v).digest("base64url");

/**
 * En-têtes de secours : le navigateur en jeu bloque parfois les cookies, alors le
 * jeton est aussi gardé dans le localStorage et renvoyé par fetch (voir SESSION_BRIDGE).
 */
export const SESSION_HEADER = "x-orbit-session";
export const CLIENT_HEADER = "x-orbit-client";

/** Jeton signé lu dans le cookie, sinon dans l'en-tête de secours. */
async function rawToken(cookie: string, header: string) {
  return (await cookies()).get(cookie)?.value || (await headers()).get(header) || null;
}

/** À appeler depuis une Server Action ou une Route Handler. Renvoie le jeton (à garder côté navigateur). */
export async function setSession(employeeId: string) {
  const payload = Buffer.from(JSON.stringify({ sub: employeeId, exp: Date.now() + MAX_AGE * 1000 })).toString("base64url");
  const token = `${payload}.${sign(payload)}`;
  (await cookies()).set(SESSION_COOKIE, token, { ...cookieOpts(), maxAge: MAX_AGE });
  return token;
}

/** Un cookie partitionné ne s'efface qu'avec les mêmes attributs. */
export async function clearSession() {
  (await cookies()).set(SESSION_COOKIE, "", { ...cookieOpts(), maxAge: 0 });
}

/** Id de l'employé connecté, ou null si cookie absent, falsifié ou expiré. */
export async function readSession(): Promise<string | null> {
  const raw = await rawToken(SESSION_COOKIE, SESSION_HEADER);
  if (!raw) return null;
  const [payload, sig] = raw.split(".");
  if (!payload || !sig) return null;
  const expected = sign(payload);
  if (sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const { sub, kind, exp } = JSON.parse(Buffer.from(payload, "base64url").toString());
    // Un cookie client (tablette) ne vaut jamais session employé
    if (kind === "client" || typeof sub !== "string" || typeof exp !== "number" || Date.now() > exp) return null;
    return sub;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------
// Session client (tablette publique), cookie séparé de celle des employés
// ---------------------------------------------------------------
export const CLIENT_COOKIE = "orbit_client2";

export async function setClientSession(clientId: string) {
  const payload = Buffer.from(JSON.stringify({ sub: clientId, kind: "client", exp: Date.now() + MAX_AGE * 1000 })).toString("base64url");
  const token = `${payload}.${sign(payload)}`;
  (await cookies()).set(CLIENT_COOKIE, token, { ...cookieOpts(), maxAge: MAX_AGE });
  return token;
}

export async function clearClientSession() {
  (await cookies()).set(CLIENT_COOKIE, "", { ...cookieOpts(), maxAge: 0 });
}

export async function readClientSession(): Promise<string | null> {
  const raw = await rawToken(CLIENT_COOKIE, CLIENT_HEADER);
  if (!raw) return null;
  const [payload, sig] = raw.split(".");
  if (!payload || !sig) return null;
  const expected = sign(payload);
  if (sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const { sub, kind, exp } = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (kind !== "client" || typeof sub !== "string" || typeof exp !== "number" || Date.now() > exp) return null;
    return sub;
  } catch {
    return null;
  }
}

/** Mot de passe libre (aucune règle de longueur), stocké hashé. */
export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("base64url");
  return `scrypt$${salt}$${scryptSync(password, salt, 32).toString("base64url")}`;
}

export function verifyPassword(password: string, stored: string) {
  const [kind, salt, hash] = stored.split("$");
  if (kind !== "scrypt" || !salt || !hash) return false;
  const a = scryptSync(password, salt, 32);
  const b = Buffer.from(hash, "base64url");
  return a.length === b.length && timingSafeEqual(a, b);
}
