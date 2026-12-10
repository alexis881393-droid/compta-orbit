"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LS_CLIENT, mayResume, readToken, storeToken } from "@/lib/session-bridge";
import { SignOut } from "@phosphor-icons/react";
import { cancelMyReservation, checkClient, login, logout, signup, type MyReservation } from "../actions";
import { RESA_STATUS } from "@/lib/catalog";
import { dateFr, money, timeFr } from "@/lib/format";
import type { Client } from "@/lib/types";
import { Badge, Button, Empty, Field, Segmented, useToast, useConfirm } from "@/components/ui";

export function Compte({ client, reservations }: { client: Client | null; reservations: MyReservation[] }) {
  const router = useRouter();
  const toast = useToast();
  const ask = useConfirm();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [form, setForm] = useState({ full_name: "", phone: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [resuming, setResuming] = useState(false);

  // Navigateur en jeu : le cookie peut être perdu, mais le jeton gardé ici rouvre la session
  useEffect(() => {
    if (client || !readToken(LS_CLIENT) || !mayResume(LS_CLIENT)) return;
    setResuming(true);
    checkClient()
      .then((ok) => {
        if (ok) return router.refresh();
        storeToken(LS_CLIENT, null);
        setResuming(false);
      })
      .catch(() => setResuming(false));
  }, [client, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const r = mode === "login" ? await login({ phone: form.phone, password: form.password }) : await signup(form);
      if (!r.ok) return toast(r.error, "err");
      storeToken(LS_CLIENT, r.data);
      toast(mode === "login" ? "Bon retour à L'Orbit" : "Bienvenue à L'Orbit");
      router.refresh();
    } catch {
      toast("Le serveur ne répond pas. Réessayez dans un instant.", "err");
    } finally {
      setBusy(false);
    }
  }

  async function cancel(r: MyReservation) {
    if (!(await ask(`Annuler votre demande pour ${r.space} ?`, { title: "Annuler la demande", confirmLabel: "Annuler la demande", cancelLabel: "Garder", danger: true }))) return;
    const res = await cancelMyReservation(r.id);
    if (!res.ok) return toast(res.error, "err");
    router.refresh();
  }

  if (!client && resuming) return <p className="py-24 text-center text-sm text-ash">Reprise de votre session…</p>;

  if (!client) {
    return (
      <div className="animate-rise mx-auto max-w-md py-6">
        <h1 className="text-center font-display text-[24px] tracking-[0.22em] text-gilded uppercase">Mon compte</h1>
        <p className="mt-3 text-center text-sm text-ash">Pour réserver et demander votre carte membre.</p>
        <div className="mt-8 flex justify-center">
          <Segmented value={mode} onChange={setMode} options={[{ value: "login", label: "Connexion" }, { value: "signup", label: "Créer un compte" }]} />
        </div>
        <form onSubmit={submit} className="frame mt-8 space-y-5 bg-coal p-6 md:p-8">
          {mode === "signup" && (
            <Field label="Prénom et nom">
              <input className="field" required autoComplete="name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} placeholder="Ex. Jordan Vance" />
            </Field>
          )}
          <Field label="Numéro de téléphone">
            <input className="field" required inputMode="tel" autoComplete="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </Field>
          <Field label="Mot de passe">
            <input type="password" className="field" required autoComplete={mode === "login" ? "current-password" : "new-password"} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </Field>
          <Button type="submit" className="w-full py-3" disabled={busy}>
            {busy ? "Un instant…" : mode === "login" ? "Se connecter" : "Créer mon compte"}
          </Button>
        </form>
      </div>
    );
  }

  const now = Date.now();
  const upcoming = reservations.filter((r) => new Date(r.starts_at).getTime() + r.duration_min * 60000 >= now && r.status !== "annulee").reverse();
  const past = reservations.filter((r) => !upcoming.includes(r)).slice(0, 12);

  const Row = ({ r }: { r: MyReservation }) => {
    const st = RESA_STATUS[r.status];
    return (
      <li className="flex flex-wrap items-center gap-4 rounded-2xl border border-line/70 bg-coal/60 px-5 py-4">
        <div className="min-w-0 flex-1">
          <p className="font-display text-[12px] tracking-[0.16em] text-bone uppercase">{r.space}</p>
          <p className="mt-1 text-xs text-ash">
            {dateFr(r.starts_at)} · {timeFr(r.starts_at)} · {r.guests} pers.
            {Number(r.included_qty) > 0 && " · compris dans la carte"}
          </p>
        </div>
        <span className="text-sm text-crimson">{r.note?.startsWith("Demande de devis") && Number(r.price) <= 0 ? "Devis" : Number(r.price) > 0 ? money(r.price) : "Offert"}</span>
        <Badge tone={st.tone}>{st.label}</Badge>
        {!r.sale_id && (r.status === "en_attente" || r.status === "confirmee") && (
          <Button size="sm" variant="ghost" onClick={() => cancel(r)}>Annuler</Button>
        )}
      </li>
    );
  };

  return (
    <div className="animate-rise space-y-12">
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="font-display text-[26px] tracking-[0.22em] text-gilded uppercase md:text-[34px]">{client.full_name}</h1>
          <p className="mt-2 text-sm text-ash">{client.phone}</p>
        </div>
        <form action={logout} onSubmit={() => storeToken(LS_CLIENT, null)}>
          <Button type="submit" variant="ghost" icon={<SignOut size={14} />}>Se déconnecter</Button>
        </form>
      </header>

      <section>
        <h2 className="rule-title mb-6">Mes réservations à venir</h2>
        {!upcoming.length ? (
          <Empty title="Rien de prévu">Réservez depuis les soirées ou le calendrier.</Empty>
        ) : (
          <ul className="space-y-3">{upcoming.map((r) => <Row key={r.id} r={r} />)}</ul>
        )}
      </section>

      {past.length > 0 && (
        <section>
          <h2 className="rule-title mb-6">Historique</h2>
          <ul className="space-y-3 opacity-80">{past.map((r) => <Row key={r.id} r={r} />)}</ul>
        </section>
      )}
    </div>
  );
}
