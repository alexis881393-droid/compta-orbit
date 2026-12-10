"use client";

import { Button } from "@/components/ui";

/** Erreur côté serveur sur la tablette : message lisible plutôt qu'un écran figé. */
export default function TabletError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <p className="font-display text-xs tracking-[0.3em] text-gold/80 uppercase">Un souci est survenu</p>
      <p className="mt-4 text-sm text-ash">La page n&apos;a pas pu se charger. Réessayez dans un instant.</p>
      {error.digest && <p className="mt-2 text-[11px] text-ash/60">Code : {error.digest}</p>}
      <Button className="mt-8" onClick={reset}>Réessayer</Button>
    </div>
  );
}
