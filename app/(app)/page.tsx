import { redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import { homePath } from "@/lib/permissions";

/** Accueil : première page à laquelle le grade a accès. */
export default async function Home() {
  const me = await getMe();
  if (!me) redirect("/login");
  redirect(homePath(me) ?? "/auth/signout?inactif=1");
}
