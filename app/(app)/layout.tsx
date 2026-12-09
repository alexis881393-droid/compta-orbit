import { redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import { Shell } from "@/components/shell/Shell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await getMe();
  if (!me) redirect("/login");
  if (me.level < 1) redirect("/auth/signout?inactif=1");
  return <Shell me={me}>{children}</Shell>;
}
