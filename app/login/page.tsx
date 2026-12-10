import { redirect } from "next/navigation";
import { OrbitMark } from "@/components/Logo";
import { needsSetup } from "@/lib/bootstrap";
import { getMe } from "@/lib/auth";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "Connexion" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ inactif?: string; out?: string; next?: string }> }) {
  const { inactif, out, next } = await searchParams;
  if (await needsSetup()) redirect("/setup");
  const me = await getMe();
  if (me && me.level >= 1) redirect("/");
  return (
    <main className="relative grid min-h-[100dvh] place-items-center overflow-hidden px-4 py-10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[38%] size-[720px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-60"
        style={{ background: "radial-gradient(circle, rgba(212,42,64,0.16), rgba(212,42,64,0) 62%)" }}
      />
      <div className="frame animate-rise relative w-full max-w-[440px] bg-coal/80 px-8 pb-10 pt-12 sm:px-11">
        <div className="flex flex-col items-center text-center">
          <OrbitMark size={64} spin />
          <h1 className="mt-6 font-display text-[34px] leading-none tracking-[0.3em] text-gilded">L&apos;ORBIT</h1>
          <p className="mt-4 text-[11px] tracking-[0.4em] text-gold/70">ROOFTOP &amp; CLUB · NEW SANTOS</p>
        </div>
        <div className="my-9 h-px bg-gradient-to-r from-transparent via-gold/40 to-transparent" />
        {inactif && (
          <p className="mb-5 rounded-xl border border-crimson/40 bg-crimson/10 px-4 py-3 text-sm text-bone">
            Ce compte est désactivé, n&apos;a pas de grade, ou son grade n&apos;a accès à aucune page. Contactez la Direction.
          </p>
        )}
        <LoginForm next={next} signedOut={!!(inactif || out)} />
      </div>
      <p className="absolute bottom-6 font-display text-[10px] tracking-[0.5em] text-gold/40">MORE THAN A CLUB</p>
    </main>
  );
}
