import { redirect } from "next/navigation";
import { OrbitMark } from "@/components/Logo";
import { needsSetup } from "@/lib/bootstrap";
import { SetupForm } from "./SetupForm";

export const metadata = { title: "Première ouverture" };
export const dynamic = "force-dynamic";

export default async function SetupPage() {
  if (!(await needsSetup())) redirect("/login");
  return (
    <main className="grid min-h-[100dvh] place-items-center px-4 py-10">
      <div className="frame animate-rise w-full max-w-[440px] bg-coal/80 px-8 pb-10 pt-12 sm:px-11">
        <div className="flex flex-col items-center text-center">
          <OrbitMark size={56} spin />
          <h1 className="mt-6 font-display text-[22px] tracking-[0.26em] text-gilded">PREMIÈRE OUVERTURE</h1>
          <p className="mt-4 text-sm text-ash">Créez le compte de la Direction. Les autres comptes se créent ensuite depuis la page Équipe.</p>
        </div>
        <div className="my-8 h-px bg-gradient-to-r from-transparent via-gold/40 to-transparent" />
        <SetupForm />
      </div>
    </main>
  );
}
