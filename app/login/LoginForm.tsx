"use client";

import { useActionState } from "react";
import { login } from "./actions";

export function LoginForm() {
  const [error, action, pending] = useActionState(login, null);

  return (
    <form action={action} className="space-y-5">
      <div>
        <label htmlFor="username" className="label">Pseudo</label>
        <input id="username" name="username" className="field" autoComplete="username" autoCapitalize="none" required placeholder="ex. jdoe" />
      </div>
      <div>
        <label htmlFor="password" className="label">Mot de passe</label>
        <input id="password" name="password" type="password" className="field" autoComplete="current-password" required />
      </div>
      {error && <p className="text-sm text-crimson" role="alert">{error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="group relative mt-2 flex w-full items-center justify-center gap-3 rounded-full bg-gold px-6 py-3.5 font-display text-[12px] tracking-[0.3em] text-ink transition-all duration-500 ease-orbit hover:bg-gold-bright active:scale-[0.98] disabled:opacity-60"
      >
        {pending ? "CONNEXION…" : "ENTRER EN SERVICE"}
      </button>
    </form>
  );
}
