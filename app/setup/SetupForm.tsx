"use client";

import { useActionState } from "react";
import { createFirstDirector } from "./actions";

export function SetupForm() {
  const [error, action, pending] = useActionState(createFirstDirector, null);
  return (
    <form action={action} className="space-y-5">
      <div>
        <label htmlFor="full_name" className="label">Nom RP</label>
        <input id="full_name" name="full_name" className="field" required placeholder="Prénom Nom en RP" />
      </div>
      <div>
        <label htmlFor="username" className="label">Pseudo (connexion)</label>
        <input id="username" name="username" className="field" required autoCapitalize="none" pattern="[a-z0-9._\-]{3,32}" placeholder="ex. direction" />
      </div>
      <div>
        <label htmlFor="password" className="label">Mot de passe</label>
        <input id="password" name="password" type="password" className="field" required minLength={8} autoComplete="new-password" />
      </div>
      {error && <p className="text-sm text-crimson" role="alert">{error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="mt-2 flex w-full items-center justify-center rounded-full bg-gold px-6 py-3.5 font-display text-[12px] tracking-[0.3em] text-ink transition-all duration-500 ease-orbit hover:bg-gold-bright active:scale-[0.98] disabled:opacity-60"
      >
        {pending ? "CRÉATION…" : "CRÉER LE COMPTE DIRECTION"}
      </button>
    </form>
  );
}
