import { requireLevel } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { RESERVABLE } from "@/lib/catalog";
import type { Product } from "@/lib/types";
import { ReservationsClient } from "./ReservationsClient";

export const metadata = { title: "Réservations" };

export default async function ReservationsPage() {
  const me = await requireLevel(1);
  const supabase = await createClient();
  const [products, staff] = await Promise.all([
    supabase.from("products").select("*").in("category", RESERVABLE).eq("active", true).order("category").order("sort"),
    supabase.from("profiles").select("id, full_name"),
  ]);
  return (
    <ReservationsClient
      me={me}
      spaces={(products.data ?? []) as Product[]}
      staff={Object.fromEntries((staff.data ?? []).map((p) => [p.id, p.full_name as string]))}
    />
  );
}
