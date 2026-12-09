"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, MagnifyingGlass, Diamond } from "@phosphor-icons/react";
import { createClient } from "@/lib/supabase/client";
import { PAYMENTS } from "@/lib/catalog";
import { dateFr, errMsg, money, num, toInputDate } from "@/lib/format";
import type { Me, MemberCard, MemberTier, Payment, TierKey } from "@/lib/types";
import { Badge, Button, Empty, Field, Modal, PageHeader, Segmented, cx, useToast } from "@/components/ui";
import { MemberCardVisual } from "@/components/product/MemberCardVisual";

const today = () => toInputDate(new Date());
const isValid = (c: MemberCard) => c.status === "active" && c.expires_at >= today();

export function CartesClient({ me, tiers, staff }: { me: Me; tiers: MemberTier[]; staff: Record<string, string> }) {
  const toast = useToast();
  const [cards, setCards] = useState<MemberCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [tierFilter, setTierFilter] = useState<TierKey | "all">("all");
  const [statusFilter, setStatusFilter] = useState<"valides" | "expirees" | "toutes">("valides");
  const [form, setForm] = useState<{ holder: string; phone: string; tier: TierKey; score: number; note: string; payment: Payment } | null>(null);
  const [renew, setRenew] = useState<MemberCard | null>(null);
  const [renewPay, setRenewPay] = useState<Payment>("especes");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await createClient().from("member_cards").select("*").order("created_at", { ascending: false });
    if (error) toast(errMsg(error), "err");
    setCards((data ?? []) as MemberCard[]);
    setLoading(false);
  }, [toast]);
  useEffect(() => {
    load();
  }, [load]);

  const tierOf = (k: TierKey) => tiers.find((t) => t.tier === k)!;
  const usedBy = (k: TierKey) => cards.filter((c) => c.tier === k && isValid(c)).length;

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return cards.filter(
      (c) =>
        (tierFilter === "all" || c.tier === tierFilter) &&
        (statusFilter === "toutes" || (statusFilter === "valides" ? isValid(c) : !isValid(c))) &&
        (!s || c.holder_name.toLowerCase().includes(s) || c.number.toLowerCase().includes(s) || (c.phone ?? "").includes(s)),
    );
  }, [cards, q, tierFilter, statusFilter]);

  const formTier = form ? tierOf(form.tier) : null;
  const scoreTooLow = !!form && !!formTier && form.score < formTier.min_score && me.level < 3;
  const blackLocked = form?.tier === "black" && me.level < 3;
  const full = !!formTier && formTier.places !== null && usedBy(formTier.tier) >= formTier.places;

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setBusy(true);
    const { error } = await createClient().rpc("create_member_card", {
      p_holder: form.holder,
      p_phone: form.phone,
      p_tier: form.tier,
      p_score: form.score,
      p_payment: form.payment,
      p_note: form.note,
    });
    setBusy(false);
    if (error) return toast(errMsg(error), "err");
    toast(`Carte ${formTier?.label} créée · ${money(formTier?.price)} encaissés`);
    setForm(null);
    load();
  }

  async function doRenew() {
    if (!renew) return;
    setBusy(true);
    const { error } = await createClient().rpc("renew_member_card", { p_id: renew.id, p_payment: renewPay });
    setBusy(false);
    if (error) return toast(errMsg(error), "err");
    toast(`Carte renouvelée · ${money(tierOf(renew.tier).price)} encaissés`);
    setRenew(null);
    load();
  }

  async function toggleSuspend(c: MemberCard) {
    const status = c.status === "active" ? "suspendue" : "active";
    const { error } = await createClient().from("member_cards").update({ status }).eq("id", c.id);
    if (error) return toast(errMsg(error), "err");
    toast(status === "suspendue" ? "Carte suspendue" : "Carte réactivée");
    load();
  }

  return (
    <>
      <PageHeader
        title="Cartes membres"
        subtitle="Le cercle de L'Orbit. Chaque création ou renouvellement encaisse un mois d'abonnement à votre nom."
        actions={
          <Button onClick={() => setForm({ holder: "", phone: "", tier: "silver", score: 0, note: "", payment: "especes" })} icon={<Plus size={14} />}>
            Nouvelle carte
          </Button>
        }
      />

      {/* Les trois cartes */}
      <section className="mb-16 grid gap-6 md:grid-cols-3">
        {tiers.map((t, i) => {
          const used = usedBy(t.tier);
          return (
            <div key={t.tier} className="animate-rise" style={{ animationDelay: `${i * 90}ms` }}>
              <MemberCardVisual tier={t.tier} label={t.label} className={cx("transition-transform duration-700 ease-orbit hover:-translate-y-1", i === 1 && "md:-translate-y-3 md:hover:-translate-y-4")} />
              <div className="mt-5 px-1">
                <div className="flex items-baseline justify-between">
                  <p className="font-display text-lg tracking-wide text-bone">
                    {money(t.price)} <span className="text-xs text-ash">/ mois</span>
                  </p>
                  <p className="text-sm text-ash">
                    <span className="text-gold-bright">{used}</span>
                    {t.places !== null ? ` / ${t.places} places` : " membres"}
                  </p>
                </div>
                <p className="mt-1 text-[11px] tracking-[0.16em] text-gold/80 uppercase">
                  Score social {num(t.min_score)} SC min. · {t.access}
                </p>
                <ul className="mt-4 space-y-1.5">
                  {t.perks.map((p) => (
                    <li key={p} className="flex items-start gap-2.5 text-sm text-bone/85">
                      <Diamond size={9} weight="fill" className="mt-1.5 shrink-0 text-crimson" />
                      {p}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          );
        })}
      </section>

      {/* Registre */}
      <h2 className="rule-title mb-6">Registre des membres</h2>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-72">
          <MagnifyingGlass size={16} weight="light" className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ash" />
          <input className="field !rounded-full !pl-10" placeholder="Nom, numéro ou téléphone" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Segmented<TierKey | "all">
          value={tierFilter}
          onChange={setTierFilter}
          options={[{ value: "all", label: "Tous" }, ...tiers.map((t) => ({ value: t.tier, label: t.label }))]}
        />
        <Segmented
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: "valides", label: "Valides" },
            { value: "expirees", label: "Expirées / suspendues" },
            { value: "toutes", label: "Toutes" },
          ]}
        />
      </div>

      {loading ? (
        <p className="text-sm text-ash">Chargement…</p>
      ) : !list.length ? (
        <Empty title="Aucun membre">Aucune carte ne correspond à ces filtres.</Empty>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line/70 bg-coal/50">
          <table className="table-orbit min-w-[860px]">
            <thead>
              <tr>
                <th>Membre</th>
                <th>Carte</th>
                <th>Score social</th>
                <th>Expire le</th>
                <th>Statut</th>
                <th>Créée par</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.map((c) => {
                const valid = isValid(c);
                return (
                  <tr key={c.id}>
                    <td>
                      <p className="text-bone">{c.holder_name}</p>
                      <p className="text-xs text-ash">{c.phone ?? "—"}</p>
                    </td>
                    <td>
                      <Badge tone={c.tier === "black" ? "gold" : c.tier === "gold" ? "gold" : "silver"}>{tierOf(c.tier)?.label}</Badge>
                      <p className="mt-1 font-display text-[10px] text-ash">{c.number}</p>
                    </td>
                    <td className="tabular-nums">{num(c.social_score)} SC</td>
                    <td className={cx(!valid && c.status === "active" && "text-crimson")}>{dateFr(c.expires_at)}</td>
                    <td>
                      {c.status === "suspendue" ? <Badge tone="crimson">Suspendue</Badge> : valid ? <Badge tone="jade">Active</Badge> : <Badge tone="ash">Expirée</Badge>}
                    </td>
                    <td className="text-ash">{staff[c.employee_id ?? ""] ?? "—"}</td>
                    <td>
                      <div className="flex justify-end gap-2">
                        <Button size="sm" variant="outline" onClick={() => { setRenewPay("especes"); setRenew(c); }}>
                          Renouveler
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => toggleSuspend(c)}>
                          {c.status === "active" ? "Suspendre" : "Réactiver"}
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Création */}
      <Modal open={!!form} onClose={() => setForm(null)} title="Nouvelle carte de membre" wide>
        {form && formTier && (
          <form onSubmit={create} className="grid gap-8 md:grid-cols-[1fr_1.1fr]">
            <div>
              <MemberCardVisual tier={form.tier} label={formTier.label} holder={form.holder || "Nom du membre"} number="ORB-•-••••" />
              <div className="mt-5 grid grid-cols-3 gap-2">
                {tiers.map((t) => (
                  <button
                    type="button"
                    key={t.tier}
                    onClick={() => setForm({ ...form, tier: t.tier })}
                    className={cx(
                      "rounded-xl border px-2 py-2 text-xs transition-all duration-500 ease-orbit",
                      form.tier === t.tier ? "border-gold bg-gold/10 text-gold-bright" : "border-line text-ash hover:text-bone",
                    )}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <p className="mt-4 text-sm text-ash">
                {money(formTier.price)} / mois · score {num(formTier.min_score)} SC min.
                {formTier.places !== null && ` · ${usedBy(formTier.tier)} / ${formTier.places} places`}
              </p>
            </div>
            <div className="space-y-4">
              <Field label="Nom du membre">
                <input className="field" required value={form.holder} onChange={(e) => setForm({ ...form, holder: e.target.value })} />
              </Field>
              <Field label="Téléphone">
                <input className="field" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </Field>
              <Field label="Score social (SC)">
                <input type="number" min={0} className="field" required value={form.score} onChange={(e) => setForm({ ...form, score: Number(e.target.value) || 0 })} />
              </Field>
              <Field label="Note">
                <input className="field" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
              </Field>
              <div>
                <span className="label">Paiement du 1er mois</span>
                <Segmented<Payment>
                  value={form.payment}
                  onChange={(payment) => setForm({ ...form, payment })}
                  options={(Object.keys(PAYMENTS) as Payment[]).map((k) => ({ value: k, label: PAYMENTS[k] }))}
                  className="w-full [&>button]:flex-1"
                />
              </div>
              {blackLocked && <p className="text-sm text-crimson">La carte Black ne se demande pas : elle est attribuée par la Direction.</p>}
              {scoreTooLow && !blackLocked && <p className="text-sm text-crimson">Score social insuffisant : {num(formTier.min_score)} SC minimum.</p>}
              {full && <p className="text-sm text-crimson">Plus aucune place disponible en {formTier.label}.</p>}
              <div className="flex justify-end gap-3 pt-2">
                <Button type="button" variant="ghost" onClick={() => setForm(null)}>Fermer</Button>
                <Button type="submit" disabled={busy || blackLocked || scoreTooLow || full}>
                  {busy ? "Création…" : `Créer et encaisser ${money(formTier.price)}`}
                </Button>
              </div>
            </div>
          </form>
        )}
      </Modal>

      {/* Renouvellement */}
      <Modal open={!!renew} onClose={() => setRenew(null)} title="Renouveler un mois">
        {renew && (
          <div className="space-y-6">
            <div className="flex items-end justify-between border-b border-line pb-5">
              <div>
                <p className="text-sm text-bone">{renew.holder_name}</p>
                <p className="text-xs text-ash">
                  {tierOf(renew.tier).label} · expire le {dateFr(renew.expires_at)}
                </p>
              </div>
              <p className="font-display text-2xl text-gilded">{money(tierOf(renew.tier).price)}</p>
            </div>
            <Segmented<Payment>
              value={renewPay}
              onChange={setRenewPay}
              options={(Object.keys(PAYMENTS) as Payment[]).map((k) => ({ value: k, label: PAYMENTS[k] }))}
              className="w-full [&>button]:flex-1"
            />
            <div className="flex justify-end gap-3">
              <Button variant="ghost" onClick={() => setRenew(null)}>Fermer</Button>
              <Button onClick={doRenew} disabled={busy}>Encaisser et prolonger d&apos;un mois</Button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
