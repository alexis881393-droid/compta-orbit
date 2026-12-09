import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "@/lib/env";

let client: SupabaseClient | undefined;

/** Accès base de données avec la clé secrète. Uniquement côté serveur. */
export function db() {
  if (client) return client;
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!SUPABASE_URL || !key) throw new Error("Variables NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SECRET_KEY manquantes.");
  client = createClient(SUPABASE_URL, key, { auth: { autoRefreshToken: false, persistSession: false } });
  return client;
}
