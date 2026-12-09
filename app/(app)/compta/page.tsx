import { requireLevel } from "@/lib/auth";
import { ComptaClient } from "./ComptaClient";

export const metadata = { title: "Comptabilité" };

export default async function ComptaPage() {
  await requireLevel(3);
  return <ComptaClient />;
}
