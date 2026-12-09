import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Grade, Me } from "@/lib/types";

export const getMe = cache(async (): Promise<Me | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from("profiles")
    .select("id, username, full_name, active, grade:grades(id, name, level, commission_pct, base_salary, sort)")
    .eq("id", user.id)
    .maybeSingle();

  if (!data) return { id: user.id, username: user.email ?? "", full_name: user.email ?? "", grade: null, level: 0 };
  const grade = (Array.isArray(data.grade) ? data.grade[0] : data.grade) as Grade | null;
  return {
    id: data.id,
    username: data.username,
    full_name: data.full_name,
    grade,
    level: data.active ? (grade?.level ?? 0) : 0,
  };
});

export async function requireLevel(min: number) {
  const me = await getMe();
  if (!me) redirect("/login");
  if (me.level < min) redirect(me.level >= 1 ? "/caisse" : "/auth/signout?inactif=1");
  return me;
}
