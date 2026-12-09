import { requireLevel } from "@/lib/auth";
import { PartenairesClient } from "./PartenairesClient";

export const metadata = { title: "Partenaires" };

export default async function PartenairesPage() {
  await requireLevel(2);
  return <PartenairesClient />;
}
