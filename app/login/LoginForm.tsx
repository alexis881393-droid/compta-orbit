"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { toAuthPassword, usernameToEmail } from "@/lib/env";

export function LoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const { error } = await createClient().auth.signInWithPassword({
      email: usernameToEmail(username),
      password: toAuthPassword(password),
    });
    if (error) {
      setError("Pseudo ou mot de passe incorrect.");
      setPending(false);
      return;
    }
    router.replace("/caisse");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div>
        <label htmlFor="username" className="label">Pseudo</label>
        <input
          id="username"
          className="field"
          autoComplete="username"
          autoCapitalize="none"
          required
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="ex. jdoe"
        />
      </div>
      <div>
        <label htmlFor="password" className="label">Mot de passe</label>
        <input
          id="password"
          type="password"
          className="field"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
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
