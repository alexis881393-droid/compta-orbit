"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Phone, User } from "@phosphor-icons/react";
import { createClient } from "@/lib/supabase/client";
import { errMsg, isoRange, money, num, periodRange } from "@/lib/format";
import { fetchAll } from "@/lib/fetch-all";
import type { Partner } from "@/lib/types";
import { Badge, Button, Empty, Field, Modal, PageHeader, Panel, PeriodPicker, Stat, useToast } from "@/components/ui";

type Draft = Omit<Partner, "id" | "created_at"> & { id?: string };
type Agg = { sales: number; revenue: number; discount: number; charges: number };

const blank: Draft = { name: "", kind: "Partenaire", contact_name: "", phone: "", discount_pct: 0, commission_pct: 0, notes: "", active: true };

export function PartenairesClient() {
  const toast = useToast();
  const [range, setRange] = useState(periodRange("mois"));
  const [partners, setPartners] = useState<Partner[]>([]);
  const [agg, setAgg] = useState<Record<string, Agg>>({});
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const sb = createClient();
    const r = isoRange(range.from, range.to);
    try {
      const [{ data: p }, sales, charges] = await Promise.all([
        sb.from("partners").select("*").order("active", { ascending: false }).order("name"),
        fetchAll<{ partner_id: string; total: number; discount: number }>((a, b) =>
          sb.from("sales").select("partner_id, total, discount").not("partner_id", "is", null).eq("voided", false).gte("created_at", r.gte).lte("created_at", r.lte).range(a, b),
        ),
        fetchAll<{ partner_id: string; amount: number }>((a, b) =>
          sb.from("charges").select("partner_id, amount").not("partner_id", "is", null).gte("spent_at", range.from).lte("spent_at", range.to).range(a, b),
        ),
      ]);
      const m: Record<string, Agg> = {};
      const get = (id: string) => (m[id] ??= { sales: 0, revenue: 0, discount: 0, charges: 0 });
      sales.forEach((s) => {
        const a = get(s.partner_id);
        a.sales++;
        a.revenue += Number(s.total);
        a.discount += Number(s.discount);
      });
      charges.forEach((c) => (get(c.partner_id).charges += Number(c.amount)));
      setPartners((p ?? []) as Partner[]);
      setAgg(m);
    } catch (e) {
      toast(errMsg(e), "err");
    }
  }, [range, toast]);
  useEffect(() => {
    load();
  }, [load]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setBusy(true);
    const { id, ...payload } = draft;
    const clean = { ...payload, contact_name: payload.contact_name || null, phone: payload.phone || null, notes: payload.notes || null };
    const sb = createClient();
    const { error } = id ? await sb.from("partners").update(clean).eq("id", id) : await sb.from("partners").insert(clean);
    setBusy(false);
    if (error) return toast(errMsg(error), "err");
    toast(id ? "Partenaire modifié" : "Partenaire ajouté");
    setDraft(null);
    load();
  }

  const totals = Object.values(agg).reduce(
    (t, a) => ({ revenue: t.revenue + a.revenue, discount: t.discount + a.discount, charges: t.charges + a.charges }),
    { revenue: 0, discount: 0, charges: 0 },
  );
  const commissionDue = partners.reduce((s, p) => s + ((agg[p.id]?.revenue ?? 0) * Number(p.commission_pct)) / 100, 0);

  return (
    <>
      <PageHeader
        title="Partenaires"
        subtitle="Collabs, apporteurs d'affaires et fournisseurs. Les ventes liées à un partenaire et ses charges sont suivies ici."
        actions={<Button onClick={() => setDraft({ ...blank })} icon={<Plus size={14} />}>Ajouter un partenaire</Button>}
      />
      <div className="mb-8">
        <PeriodPicker from={range.from} to={range.to} onChange={setRange} />
      </div>
      <div className="mb-12 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="CA apporté" value={money(totals.revenue)} accent="gold" />
        <Stat label="Remises accordées" value={money(totals.discount)} />
        <Stat label="Commissions dues" value={money(commissionDue)} accent="crimson" />
        <Stat label="Charges partenaires" value={money(totals.charges)} />
      </div>

      <h2 className="rule-title mb-6">Annuaire</h2>
      {!partners.length ? (
        <Empty title="Aucun partenaire">Ajoutez votre premier partenaire pour suivre ce qu&apos;il rapporte.</Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {partners.map((p) => {
            const a = agg[p.id] ?? { sales: 0, revenue: 0, discount: 0, charges: 0 };
            const commission = (a.revenue * Number(p.commission_pct)) / 100;
            return (
              <Panel key={p.id} coreClassName={p.active ? "" : "opacity-55"}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-display text-[15px] tracking-[0.16em] text-gold-bright uppercase">{p.name}</p>
                    <p className="mt-1 text-xs text-ash">{p.kind}</p>
                  </div>
                  <div className="flex gap-1.5">
                    {Number(p.discount_pct) > 0 && <Badge tone="jade">−{num(p.discount_pct)} % client</Badge>}
                    {Number(p.commission_pct) > 0 && <Badge tone="crimson">{num(p.commission_pct)} % com.</Badge>}
                    {!p.active && <Badge tone="ash">Inactif</Badge>}
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-xs text-ash">
                  {p.contact_name && (
                    <span className="inline-flex items-center gap-1.5"><User size={13} weight="light" /> {p.contact_name}</span>
                  )}
                  {p.phone && (
                    <span className="inline-flex items-center gap-1.5"><Phone size={13} weight="light" /> {p.phone}</span>
                  )}
                </div>
                {p.notes && <p className="mt-3 text-sm text-bone/80">{p.notes}</p>}
                <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line/60 pt-4 text-sm">
                  <div>
                    <dt className="text-[10px] tracking-[0.2em] text-ash uppercase">Ventes</dt>
                    <dd className="mt-0.5 text-bone">{a.sales}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] tracking-[0.2em] text-ash uppercase">CA apporté</dt>
                    <dd className="mt-0.5 font-display text-gilded">{money(a.revenue)}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] tracking-[0.2em] text-ash uppercase">Commission due</dt>
                    <dd className="mt-0.5 text-crimson">{money(commission)}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] tracking-[0.2em] text-ash uppercase">Charges</dt>
                    <dd className="mt-0.5 text-bone">{money(a.charges)}</dd>
                  </div>
                </dl>
                <div className="mt-4 flex justify-end">
                  <Button size="sm" variant="ghost" onClick={() => setDraft({ ...p })}>Modifier</Button>
                </div>
              </Panel>
            );
          })}
        </div>
      )}

      <Modal open={!!draft} onClose={() => setDraft(null)} title={draft?.id ? "Modifier le partenaire" : "Nouveau partenaire"}>
        {draft && (
          <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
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
            <Field label="Contact">
              <input className="field" value={draft.contact_name ?? ""} onChange={(e) => setDraft({ ...draft, contact_name: e.target.value })} />
            </Field>
            <Field label="Téléphone">
              <input className="field" value={draft.phone ?? ""} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} />
            </Field>
            <Field label="Statut">
              <select className="field" value={draft.active ? "1" : "0"} onChange={(e) => setDraft({ ...draft, active: e.target.value === "1" })}>
                <option value="1">Actif</option>
                <option value="0">Inactif</option>
              </select>
            </Field>
            <Field label="Remise client (%)" hint="Appliquée à la caisse quand le partenaire est choisi">
              <input type="number" min={0} max={100} step="0.5" className="field" value={draft.discount_pct} onChange={(e) => setDraft({ ...draft, discount_pct: Number(e.target.value) || 0 })} />
            </Field>
            <Field label="Commission (%)" hint="Reversée au partenaire sur le CA apporté">
              <input type="number" min={0} max={100} step="0.5" className="field" value={draft.commission_pct} onChange={(e) => setDraft({ ...draft, commission_pct: Number(e.target.value) || 0 })} />
            </Field>
            <Field label="Notes" className="sm:col-span-2">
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
