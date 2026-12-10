import { db } from "@/lib/supabase/admin";
import { getClient } from "@/lib/tablette";
import type { MyReservation } from "../actions";
import { Compte } from "./Compte";

export const metadata = { title: "Mon compte" };

export default async function TabletAccount() {
  const client = await getClient();
  if (!client) return <Compte client={null} reservations={[]} />;
  const { data } = await db()
    .from("reservations")
    .select("id, space, starts_at, duration_min, guests, price, status, sale_id, note, included_qty")
    .eq("client_id", client.id)
    .order("starts_at", { ascending: false })
    .limit(40);
  return <Compte client={client} reservations={(data ?? []) as MyReservation[]} />;
}
