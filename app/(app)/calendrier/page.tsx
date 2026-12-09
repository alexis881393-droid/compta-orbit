import { requirePerm } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import { CalendrierClient } from "./CalendrierClient";

export const metadata = { title: "Calendrier" };

export default async function CalendrierPage() {
  const me = await requirePerm("calendrier");
  const { data: staff } = await db().from("profiles").select("id, full_name").eq("active", true).order("full_name");
  return <CalendrierClient me={me} staff={Object.fromEntries((staff ?? []).map((p) => [p.id, p.full_name as string]))} />;
}
