"use client";

import { useActionState, useState } from "react";
import { login, signup } from "./actions";

const SUBMIT =
  "group relative mt-2 flex w-full items-center justify-center gap-3 rounded-full bg-gold px-6 py-3.5 font-display text-[12px] tracking-[0.3em] text-ink transition-all duration-500 ease-orbit hover:bg-gold-bright active:scale-[0.98] disabled:opacity-60";

export function LoginForm() {
  const [tab, setTab] = useState<"login" | "signup">("login");

  return (
    <>
      <div className="mb-7 grid grid-cols-2 rounded-full border border-line/70 bg-ink/50 p-1" role="tablist">
        {(
          [
            ["login", "Connexion"],
            ["signup", "Créer mon compte"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`rounded-full px-3 py-2 text-xs transition-all duration-500 ease-orbit ${tab === k ? "bg-gold text-ink" : "text-ash hover:text-bone"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "login" ? <Login /> : <Signup onDone={() => setTab("login")} />}
    </>
  );
}

function Login() {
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
      <button type="submit" disabled={pending} className={SUBMIT}>
        {pending ? "CONNEXION…" : "ENTRER EN SERVICE"}
      </button>
    </form>
  );
}

function Signup({ onDone }: { onDone: () => void }) {
  const [state, action, pending] = useActionState(signup, { error: null, done: false });

  if (state.done)
    return (
      <div className="space-y-5 text-center">
        <p className="rounded-xl border border-jade/40 bg-jade/10 px-4 py-4 text-sm text-bone">
          Compte créé. La Direction doit maintenant l&apos;activer et vous attribuer un grade. Vous pourrez ensuite vous connecter avec votre pseudo.
        </p>
        <button type="button" onClick={onDone} className={SUBMIT}>
          RETOUR À LA CONNEXION
        </button>
      </div>
    );

  return (
    <form action={action} className="space-y-5">
      <div>
        <label htmlFor="s-name" className="label">Nom RP</label>
        <input id="s-name" name="full_name" className="field" required maxLength={80} placeholder="Prénom Nom" autoComplete="off" />
      </div>
      <div>
        <label htmlFor="s-user" className="label">Pseudo (connexion)</label>
        <input
          id="s-user"
          name="username"
          className="field"
          required
          pattern="[a-z0-9._\-]{2,32}"
          title="Minuscules, chiffres, point ou tiret"
          autoCapitalize="none"
          autoComplete="username"
          placeholder="ex. jdoe"
          onChange={(e) => (e.target.value = e.target.value.toLowerCase().replace(/\s/g, ""))}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="s-pwd" className="label">Mot de passe</label>
          <input id="s-pwd" name="password" type="password" className="field" required minLength={4} autoComplete="new-password" />
        </div>
        <div>
          <label htmlFor="s-confirm" className="label">Confirmer</label>
          <input id="s-confirm" name="confirm" type="password" className="field" required minLength={4} autoComplete="new-password" />
        </div>
      </div>
      {state.error && <p className="text-sm text-crimson" role="alert">{state.error}</p>}
      <button type="submit" disabled={pending} className={SUBMIT}>
        {pending ? "CRÉATION…" : "DEMANDER UN ACCÈS"}
      </button>
    </form>
  );
}
