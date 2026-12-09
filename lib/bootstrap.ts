import "server-only";
import { db } from "@/lib/supabase/admin";

/** true tant qu'aucun compte n'existe : la page /setup est alors ouverte. */
export async function needsSetup() {
  try {
    const { count, error } = await db().from("profiles").select("id", { count: "exact", head: true });
    if (error) return false;
    return (count ?? 0) === 0;
  } catch {
    return false;
  }
}
