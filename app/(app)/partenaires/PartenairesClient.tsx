"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Phone, User } from "@phosphor-icons/react";
import { partnersOverview, savePartner, type PartnerAgg } from "./actions";
import { money, num } from "@/lib/format";
import { weekBounds, type WeekRef } from "@/lib/weeks";
import { WeekPicker } from "@/components/WeekPicker";
import type { Partner, PartnerSide } from "@/lib/types";
import { Badge, Button, Empty, Field, Modal, PageHeader, Panel, Segmented, Stat, useToast } from "@/components/ui";

type Draft = Omit<Partner, "id" | "created_at"> & { id?: string };
type Agg = PartnerAgg;

const ZERO: Agg = { sales: 0, revenue: 0, discount: 0, charges: 0 };

const blank = (side: PartnerSide): Draft => ({
  name: "",
  kind: side === "client" ? "Collab carte" : "Fournisseur",
  contact_name: "",
  phone: "",
  discount_pct: 0,
  commission_pct: 0,
  side,
  orbit_pct: 0,
  notes: "",
  active: true,
});

function Figure({ label, value, className = "text-bone" }: { label: string; value: React.ReactNode; className?: string }) {
  return (
    <div>
      <dt className="text-[10px] tracking-[0.2em] text-ash uppercase">{label}</dt>
      <dd className={`mt-0.5 ${className}`}>{value}</dd>
    </div>
  );
}

function Contact({ p }: { p: Partner }) {
  if (!p.contact_name && !p.phone) return null;
  return (
    <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-xs text-ash">
      {p.contact_name && (
        <span className="inline-flex items-center gap-1.5"><User size={13} weight="light" /> {p.contact_name}</span>
      )}
      {p.phone && (
        <span className="inline-flex items-center gap-1.5"><Phone size={13} weight="light" /> {p.phone}</span>
      )}
    </div>
  );
}

export function PartenairesClient({ weeks, canManage }: { weeks: WeekRef[]; canManage: boolean }) {
  const toast = useToast();
  const [week, setWeek] = useState<WeekRef>(weeks[0]);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [agg, setAgg] = useState<Record<string, Agg>>({});
  const [full, setFull] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await partnersOverview(weekBounds(week));
    if (!res.ok) return toast(res.error, "err");
    setPartners(res.data.partners);
    setAgg(res.data.agg);
    setFull(res.data.full);
    setLoaded(true);
  }, [week, toast]);
  useEffect(() => {
    load();
  }, [load]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setBusy(true);
    const { id, ...payload } = draft;
    const res = await savePartner(id, payload);
    setBusy(false);
    if (!res.ok) return toast(res.error, "err");
    toast(id ? "Partenaire modifié" : "Partenaire ajouté");
    setDraft(null);
    load();
  }

  const clients = partners.filter((p) => p.side !== "orbit");
  const providers = partners.filter((p) => p.side === "orbit");
  const sum = (list: Partner[], f: (a: Agg, p: Partner) => number) => list.reduce((s, p) => s + f(agg[p.id] ?? ZERO, p), 0);
  const commissionOf = (a: Agg, p: Partner) => (a.revenue * Number(p.commission_pct)) / 100;

  const edit = (p: Partner) =>
    canManage && (
      <div className="mt-4 flex justify-end">
        <Button size="sm" variant="ghost" onClick={() => setDraft({ ...p, orbit_pct: Number(p.orbit_pct ?? 0) })}>Modifier</Button>
      </div>
    );

  return (
    <>
      <PageHeader
        title="Partenaires"
        subtitle={
          full
            ? "Deux sens de partenariat : ceux qui profitent de L'Orbit, et ceux dont L'Orbit profite."
            : "Les avantages dont L'Orbit profite chez ses partenaires."
        }
      />

      {full && (
        <>
          <div className="mb-10">
            <WeekPicker weeks={weeks} value={week.id} onChange={setWeek} />
          </div>

          {/* Partie 1 : le partenaire profite de L'Orbit */}
          <section className="mb-16">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0 flex-1">
                <h2 className="rule-title">Ils profitent de L&apos;Orbit</h2>
                <p className="mt-2 text-sm text-ash">Remise sur tous les services du club, appliquée à la caisse quand le partenaire est choisi.</p>
              </div>
              {canManage && (
                <Button onClick={() => setDraft(blank("client"))} icon={<Plus size={14} />}>Ajouter</Button>
              )}
            </div>
            <div className="mb-8 grid gap-4 sm:grid-cols-3">
              <Stat label="CA apporté" value={money(sum(clients, (a) => a.revenue))} accent="gold" />
              <Stat label="Remises accordées" value={money(sum(clients, (a) => a.discount))} />
              <Stat label="Commissions dues" value={money(sum(clients, commissionOf))} accent="crimson" />
            </div>
            {!clients.length ? (
              <Empty title="Aucun partenaire">Aucun partenaire ne profite encore de L&apos;Orbit.</Empty>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
                {clients.map((p) => {
                  const a = agg[p.id] ?? ZERO;
                  return (
                    <Panel key={p.id} coreClassName={p.active ? "" : "opacity-55"}>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-display text-[15px] tracking-[0.16em] text-gold-bright uppercase">{p.name}</p>
                          <p className="mt-1 text-xs text-ash">{p.kind}</p>
                        </div>
                        <div className="flex gap-1.5">
                          {Number(p.discount_pct) > 0 && <Badge tone="jade">−{num(p.discount_pct)} % partout</Badge>}
                          {Number(p.commission_pct) > 0 && <Badge tone="crimson">{num(p.commission_pct)} % com.</Badge>}
                          {!p.active && <Badge tone="ash">Inactif</Badge>}
                        </div>
                      </div>
                      <Contact p={p} />
                      {p.notes && <p className="mt-3 text-sm text-bone/80">{p.notes}</p>}
                      <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line/60 pt-4 text-sm">
                        <Figure label="Ventes" value={a.sales} />
                        <Figure label="CA apporté" value={money(a.revenue)} className="font-display text-gilded" />
                        <Figure label="Remises" value={money(a.discount)} />
                        <Figure label="Commission due" value={money(commissionOf(a, p))} className="text-crimson" />
                      </dl>
                      {edit(p)}
                    </Panel>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}

      {/* Partie 2 : L'Orbit profite du partenaire */}
      <section>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <h2 className="rule-title">L&apos;Orbit en profite</h2>
            <p className="mt-2 text-sm text-ash">Les avantages que nos partenaires accordent à L&apos;Orbit.</p>
          </div>
          {canManage && (
            <Button onClick={() => setDraft(blank("orbit"))} icon={<Plus size={14} />}>Ajouter</Button>
          )}
        </div>
        {full && (
          <div className="mb-8 grid gap-4 sm:grid-cols-3">
            <Stat label="Charges chez ces partenaires" value={money(sum(providers, (a) => a.charges))} />
          </div>
        )}
        {!providers.length ? (
          loaded && <Empty title="Aucun avantage">Aucun partenaire n&apos;accorde encore d&apos;avantage à L&apos;Orbit.</Empty>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {providers.map((p) => (
              <Panel key={p.id} coreClassName={p.active ? "" : "opacity-55"}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-display text-[15px] tracking-[0.16em] text-gold-bright uppercase">{p.name}</p>
                    <p className="mt-1 text-xs text-ash">{p.kind}</p>
                  </div>
                  <div className="flex gap-1.5">
                    {Number(p.orbit_pct) > 0 && <Badge tone="gold">−{num(p.orbit_pct)} % pour L&apos;Orbit</Badge>}
                    {!p.active && <Badge tone="ash">Inactif</Badge>}
                  </div>
                </div>
                <Contact p={p} />
                {p.notes && <p className="mt-3 text-sm text-bone/80">{p.notes}</p>}
                {full && (
                  <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line/60 pt-4 text-sm">
                    <Figure label="Charges de la semaine" value={money((agg[p.id] ?? ZERO).charges)} />
                  </dl>
                )}
                {edit(p)}
              </Panel>
            ))}
          </div>
        )}
      </section>

      <Modal open={!!draft} onClose={() => setDraft(null)} title={draft?.id ? "Modifier le partenaire" : "Nouveau partenaire"}>
        {draft && (
          <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Segmented<PartnerSide>
                value={draft.side}
                onChange={(side) => setDraft({ ...draft, side })}
                options={[
                  { value: "client", label: "Il profite de L'Orbit" },
                  { value: "orbit", label: "L'Orbit en profite" },
                ]}
              />
            </div>
            <Field label="Nom" className="sm:col-span-2">
              <input className="field" required value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </Field>
            <Field label="Type">
              <input className="field" list="partner-kinds" value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value })} />
              <datalist id="partner-kinds">
                <option value="Collab carte" />
                <option value="Apporteur d'affaires" />
                <option value="Fournisseur" />
                <option value="Entreprise" />
                <option value="Organisateur d'événements" />
              </datalist>
            </Field>
            <Field label="Statut">
              <select className="field" value={draft.active ? "1" : "0"} onChange={(e) => setDraft({ ...draft, active: e.target.value === "1" })}>
                <option value="1">Actif</option>
                <option value="0">Inactif</option>
              </select>
            </Field>
            <Field label="Contact">
              <input className="field" value={draft.contact_name ?? ""} onChange={(e) => setDraft({ ...draft, contact_name: e.target.value })} />
            </Field>
            <Field label="Téléphone">
              <input className="field" value={draft.phone ?? ""} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} />
            </Field>
            {draft.side === "client" ? (
              <>
                <Field label="Remise globale (%)" hint="Sur tous les services de L'Orbit, à la caisse">
                  <input type="number" min={0} max={100} step="0.5" className="field" value={draft.discount_pct} onChange={(e) => setDraft({ ...draft, discount_pct: Number(e.target.value) || 0 })} />
                </Field>
                <Field label="Commission (%)" hint="Reversée au partenaire sur le CA apporté">
                  <input type="number" min={0} max={100} step="0.5" className="field" value={draft.commission_pct} onChange={(e) => setDraft({ ...draft, commission_pct: Number(e.target.value) || 0 })} />
                </Field>
              </>
            ) : (
              <Field label="Remise pour L'Orbit (%)" hint="Ce que le partenaire accorde à L'Orbit" className="sm:col-span-2">
                <input type="number" min={0} max={100} step="0.5" className="field" value={draft.orbit_pct} onChange={(e) => setDraft({ ...draft, orbit_pct: Number(e.target.value) || 0 })} />
              </Field>
            )}
            <Field label={draft.side === "client" ? "Notes" : "Détail de l'avantage"} className="sm:col-span-2">
              <textarea className="field min-h-20" value={draft.notes ?? ""} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} />
            </Field>
            <div className="flex justify-end gap-3 sm:col-span-2">
              <Button type="button" variant="ghost" onClick={() => setDraft(null)}>Fermer</Button>
              <Button type="submit" disabled={busy}>{draft.id ? "Enregistrer" : "Ajouter"}</Button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
