import "server-only";
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const SESSION_COOKIE = "orbit_session";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 jours

function secret() {
  const s = process.env.SESSION_SECRET ?? process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!s) throw new Error("SESSION_SECRET manquante.");
  return s;
}

const sign = (v: string) => createHmac("sha256", secret()).update(v).digest("base64url");

/** À appeler depuis une Server Action ou une Route Handler. */
export async function setSession(employeeId: string) {
  const payload = Buffer.from(JSON.stringify({ sub: employeeId, exp: Date.now() + MAX_AGE * 1000 })).toString("base64url");
  (await cookies()).set(SESSION_COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function clearSession() {
  (await cookies()).delete(SESSION_COOKIE);
}

/** Id de l'employé connecté, ou null si cookie absent, falsifié ou expiré. */
export async function readSession(): Promise<string | null> {
  const raw = (await cookies()).get(SESSION_COOKIE)?.value;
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
export const CLIENT_COOKIE = "orbit_client";

export async function setClientSession(clientId: string) {
  const payload = Buffer.from(JSON.stringify({ sub: clientId, kind: "client", exp: Date.now() + MAX_AGE * 1000 })).toString("base64url");
  (await cookies()).set(CLIENT_COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function clearClientSession() {
  (await cookies()).delete(CLIENT_COOKIE);
}

export async function readClientSession(): Promise<string | null> {
  const raw = (await cookies()).get(CLIENT_COOKIE)?.value;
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
