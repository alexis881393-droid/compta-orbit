"use client";

import { can } from "@/lib/permissions";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, MagnifyingGlass, Diamond } from "@phosphor-icons/react";
import { activateCardRequest, answerCardRequest, createCard, linkCardClient, listCardRequests, listCards, listClients, renewCard, setCardStatus } from "./actions";
import { SearchSelect } from "@/components/SearchSelect";
import { CARD_REQUEST_STATUS } from "@/lib/catalog";
import { dateFr, money, num, toInputDate } from "@/lib/format";
import type { CardRequest, Client, Me, MemberCard, MemberTier, Payment, TierKey } from "@/lib/types";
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
  const [busy, setBusy] = useState(false);
  const [requests, setRequests] = useState<CardRequest[]>([]);
  const [activating, setActivating] = useState<{ req: CardRequest; score: number } | null>(null);
  const canHandle = can(me, "cartes_creer");
  const [clients, setClients] = useState<Client[]>([]);
  const [linking, setLinking] = useState<{ card: MemberCard; clientId: string } | null>(null);
  const clientName = (id: string | null | undefined) => clients.find((x) => x.id === id)?.full_name;

  const loadClients = useCallback(async () => {
    const r = await listClients();
    if (!r.ok) {
      toast(`Comptes tablette illisibles : ${r.error}`, "err");
      return [] as Client[];
    }
    setClients(r.data);
    return r.data;
  }, [toast]);

  useEffect(() => {
    loadClients();
  }, [loadClients]);

  async function openLink(c: MemberCard) {
    setLinking({ card: c, clientId: c.client_id ?? "" });
    // Liste rechargée à chaque ouverture : un compte créé à l'instant apparaît tout de suite
    const fresh = await loadClients();
    // Proposition automatique : le compte qui a le même numéro que la carte
    const digits = (s: string | null) => (s ?? "").replace(/\D/g, "");
    const match = c.client_id ?? fresh.find((x) => digits(x.phone) && digits(x.phone) === digits(c.phone))?.id ?? "";
    setLinking((l) => (l && l.card.id === c.id ? { ...l, clientId: l.clientId || match } : l));
  }

  async function saveLink(clientId: string | null) {
    if (!linking) return;
    setBusy(true);
    const r = await linkCardClient(linking.card.id, clientId);
    setBusy(false);
    if (!r.ok) return toast(r.error, "err");
    toast(clientId ? `Carte reliée au compte de ${clientName(clientId)}` : "Carte déliée du compte");
    setLinking(null);
    load();
  }

  const loadRequests = useCallback(async () => {
    const r = await listCardRequests();
    if (r.ok) setRequests(r.data);
  }, []);

  const load = useCallback(async () => {
    const r = await listCards();
    if (!r.ok) toast(r.error, "err");
    setCards(r.ok ? r.data : []);
    setLoading(false);
    loadRequests();
  }, [toast, loadRequests]);
  useEffect(() => {
    load();
    // Les demandes de la tablette publique arrivent en direct
    const t = setInterval(loadRequests, 20000);
    return () => clearInterval(t);
  }, [load, loadRequests]);

  async function answer(req: CardRequest, status: "acceptee" | "refusee") {
    const r = await answerCardRequest(req.id, status);
    if (!r.ok) return toast(r.error, "err");
    toast(status === "acceptee" ? "Demande acceptée : la carte s'active au règlement" : "Demande refusée");
    loadRequests();
  }

  async function activate(e: React.FormEvent) {
    e.preventDefault();
    if (!activating) return;
    setBusy(true);
    const r = await activateCardRequest(activating.req.id, activating.score);
    setBusy(false);
    if (!r.ok) return toast(r.error, "err");
    const t = tierOf(activating.req.tier);
    toast(`Carte ${t.label} activée · ${money(t.price)} encaissés`);
    setActivating(null);
    load();
  }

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
  const scoreTooLow = !!form && !!formTier && form.score < formTier.min_score && !can(me, "cartes_direction");
  const blackLocked = form?.tier === "black" && !can(me, "cartes_direction");
  const full = !!formTier && formTier.places !== null && usedBy(formTier.tier) >= formTier.places;

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setBusy(true);
    const r = await createCard(form);
    setBusy(false);
    if (!r.ok) return toast(r.error, "err");
    toast(`Carte ${formTier?.label} créée · ${money(formTier?.price)} encaissés`);
    setForm(null);
    load();
  }

  async function doRenew() {
    if (!renew) return;
    setBusy(true);
    const r = await renewCard(renew.id, "especes");
    setBusy(false);
    if (!r.ok) return toast(r.error, "err");
    toast(`Carte renouvelée · ${money(tierOf(renew.tier).price)} encaissés`);
    setRenew(null);
    load();
  }

  async function toggleSuspend(c: MemberCard) {
    const status = c.status === "active" ? "suspendue" : "active";
    const r = await setCardStatus(c.id, status);
    if (!r.ok) return toast(r.error, "err");
    toast(status === "suspendue" ? "Carte suspendue" : "Carte réactivée");
    load();
  }

  return (
    <>
      <PageHeader
        title="Cartes membres"
        subtitle="Le cercle de L'Orbit. Chaque création ou renouvellement encaisse un mois d'abonnement à votre nom."
        actions={
          can(me, "cartes_creer") ? (
            <Button onClick={() => setForm({ holder: "", phone: "", tier: "silver", score: 0, note: "", payment: "especes" })} icon={<Plus size={14} />}>
              Nouvelle carte
            </Button>
          ) : undefined
        }
      />

      {requests.length > 0 && (
        <section className="mb-14">
          <h2 className="rule-title mb-6">
            Demandes d&apos;abonnement <span className="ml-2 rounded-full bg-crimson px-2 py-0.5 text-[11px] text-bone">{requests.length}</span>
          </h2>
          <ul className="space-y-3">
            {requests.map((req) => {
              const t = tierOf(req.tier);
              const st = CARD_REQUEST_STATUS[req.status];
              return (
                <li key={req.id} className="flex flex-wrap items-center gap-4 rounded-2xl border border-line/70 bg-coal/60 px-5 py-4">
                  <MemberCardVisual tier={req.tier} label={t.label} className="w-24 shrink-0 rounded-md" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-bone">{req.client?.full_name ?? "Client"}</p>
                    <p className="mt-1 text-xs text-ash">
                      {req.client?.phone} · {num(req.social_score)} SC déclarés · le {dateFr(req.created_at)}
                    </p>
                  </div>
                  <Badge tone={st.tone}>{st.label}</Badge>
                  {canHandle && req.status === "demande" && (
                    <>
                      <Button size="sm" variant="outline" onClick={() => answer(req, "acceptee")}>Accepter</Button>
                      <Button size="sm" variant="ghost" onClick={() => answer(req, "refusee")}>Refuser</Button>
                    </>
                  )}
                  {canHandle && req.status === "acceptee" && (
                    <>
                      <Button size="sm" onClick={() => setActivating({ req, score: req.social_score })}>Activer après règlement</Button>
                      <Button size="sm" variant="ghost" onClick={() => answer(req, "refusee")}>Refuser</Button>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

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
                      {c.client_id && <p className="mt-1 text-[11px] text-jade">Compte tablette · {clientName(c.client_id) ?? "relié"}</p>}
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
                        {can(me, "cartes_renouveler") && (
                          <Button size="sm" variant="outline" onClick={() => setRenew(c)}>
                            Renouveler
                          </Button>
                        )}
                        {canHandle && (
                          <Button size="sm" variant="ghost" onClick={() => openLink(c)}>
                            {c.client_id ? "Compte" : "Relier un compte"}
                          </Button>
                        )}
                        {can(me, "cartes_statut") && (
                          <Button size="sm" variant="ghost" onClick={() => toggleSuspend(c)}>
                            {c.status === "active" ? "Suspendre" : "Réactiver"}
                          </Button>
                        )}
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
            <div className="flex justify-end gap-3">
              <Button variant="ghost" onClick={() => setRenew(null)}>Fermer</Button>
              <Button onClick={doRenew} disabled={busy}>Encaisser et prolonger d&apos;un mois</Button>
            </div>
          </div>
        )}
      </Modal>
      <Modal open={!!activating} onClose={() => setActivating(null)} title="Activer la carte">
        {activating && (
          <form onSubmit={activate} className="space-y-5">
            <p className="text-sm text-ash">
              Carte {tierOf(activating.req.tier).label} au nom de <span className="text-bone">{activating.req.client?.full_name}</span>. Le premier mois,{" "}
              {money(tierOf(activating.req.tier).price)}, est encaissé à votre nom.
            </p>
            <Field label="Score social vérifié (SC)">
              <input type="number" min={0} className="field" required value={activating.score} onChange={(e) => setActivating({ ...activating, score: Number(e.target.value) || 0 })} />
            </Field>
            <div className="flex justify-end gap-3">
              <Button type="button" variant="ghost" onClick={() => setActivating(null)}>Fermer</Button>
              <Button type="submit" disabled={busy}>Encaisser et activer</Button>
            </div>
          </form>
        )}
      </Modal>
      <Modal open={!!linking} onClose={() => setLinking(null)} title="Relier à un compte tablette">
        {linking && (
          <div className="space-y-5">
            <p className="text-sm text-ash">
              Carte {tierOf(linking.card.tier)?.label} n° {linking.card.number} de <span className="text-bone">{linking.card.holder_name}</span>. Une fois reliée, le client la voit
              sur la tablette avec ses droits et ses réservations comprises.
            </p>
            <Field label="Compte client">
              <SearchSelect
                ariaLabel="Compte client"
                value={linking.clientId}
                onChange={(clientId) => setLinking({ ...linking, clientId })}
                emptyLabel="Aucun compte"
                placeholder="Nom ou numéro…"
                options={clients.map((x) => ({ value: x.id, label: x.full_name, keywords: x.phone, meta: <span className="shrink-0 text-xs text-ash">{x.phone}</span> }))}
              />
            </Field>
            {!clients.length && <p className="text-xs text-ash">Aucun client n&apos;a encore créé de compte sur la tablette.</p>}
            <div className="flex flex-wrap justify-end gap-3">
              {linking.card.client_id && (
                <Button type="button" variant="ghost" className="hover:!text-crimson" disabled={busy} onClick={() => saveLink(null)}>Délier</Button>
              )}
              <Button type="button" variant="ghost" onClick={() => setLinking(null)}>Fermer</Button>
              <Button type="button" disabled={busy || !linking.clientId} onClick={() => saveLink(linking.clientId)}>Relier la carte</Button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
