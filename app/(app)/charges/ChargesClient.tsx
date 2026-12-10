"use client";

import { can } from "@/lib/permissions";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Trash } from "@phosphor-icons/react";
import { addCharge, deleteCharge, listCharges } from "./actions";
import { chargeLabel } from "@/lib/catalog";
import { dateFr, money, toInputDate } from "@/lib/format";
import { weekBounds, type WeekRef } from "@/lib/weeks";
import { WeekPicker } from "@/components/WeekPicker";
import type { Charge, ChargeCategory, Me, Partner, Payment } from "@/lib/types";
import { Bar, Button, Empty, Field, PageHeader, Panel, Stat, useToast, useConfirm } from "@/components/ui";

const blank = () => ({
  label: "",
  category: "autre" as ChargeCategory,
  amount: "",
  spent_at: toInputDate(new Date()),
  supplier: "",
  partner_id: "",
  payment_method: "especes" as Payment,
  note: "",
});

export function ChargesClient({ me, weeks, partners, staff }: { me: Me; weeks: WeekRef[]; partners: Partner[]; staff: Record<string, string> }) {
  const canAdd = can(me, "charges_ajouter");
  const toast = useToast();
  const ask = useConfirm();
  const [week, setWeek] = useState<WeekRef>(weeks[0]);
  const [rows, setRows] = useState<Charge[]>([]);
  const [catFilter, setCatFilter] = useState<ChargeCategory | "">("");
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const b = weekBounds(week);
    const res = await listCharges(b.gteIso, b.lteIso);
    if (res.ok) setRows(res.data);
    else toast(res.error, "err");
  }, [week, toast]);
  useEffect(() => {
    load();
  }, [load]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const amount = Number(form.amount);
    if (!(amount > 0)) return toast("Indiquez un montant supérieur à 0.", "err");
    setBusy(true);
    const res = await addCharge({
        label: form.label.trim(),
        category: form.category,
        amount,
        spent_at: form.spent_at,
        supplier: form.supplier.trim() || null,
        partner_id: form.partner_id || null,
        payment_method: form.payment_method,
      note: form.note.trim() || null,
    });
    setBusy(false);
    if (!res.ok) return toast(res.error, "err");
    toast(`Charge enregistrée · ${money(amount)}`);
    setForm({ ...blank(), category: form.category, spent_at: form.spent_at });
    load();
  }

  async function remove(c: Charge) {
    if (!(await ask(`Supprimer la charge « ${c.label} » (${money(c.amount)}) ?`, { title: "Supprimer la charge", confirmLabel: "Supprimer", danger: true }))) return;
    const res = await deleteCharge(c.id);
    if (!res.ok) return toast(res.error, "err");
    load();
  }

  const byCat = useMemo(() => {
    const m = new Map<string, number>();
    rows.forEach((r) => m.set(r.category, (m.get(r.category) ?? 0) + Number(r.amount)));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [rows]);
  const total = rows.reduce((s, r) => s + Number(r.amount), 0);
  const max = byCat[0]?.[1] ?? 0;
  const list = catFilter ? rows.filter((r) => r.category === catFilter) : rows;
  const partnerName = (id: string | null) => partners.find((p) => p.id === id)?.name;

  return (
    <>
      <PageHeader title="Charges" subtitle="Toutes les dépenses du club : stock, loyer, énergie, sécurité, partenaires…" />

      <div className={canAdd ? "grid gap-8 xl:grid-cols-[420px_minmax(0,1fr)]" : ""}>
        {canAdd && (
        <div className="space-y-8 xl:sticky xl:top-8 xl:self-start">
          <Panel>
            <h2 className="rule-title mb-6">Nouvelle charge</h2>
            <form onSubmit={add} className="grid grid-cols-2 gap-4">
              <Field label="Libellé" className="col-span-2">
                <input className="field" required value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="Livraison spiritueux, facture électricité…" />
              </Field>
              <Field label="Montant (N$)">
                <input type="number" min={0} step="0.01" inputMode="decimal" className="field" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
              </Field>
              <Field label="Date">
                <input type="date" className="field" required value={form.spent_at} onChange={(e) => setForm({ ...form, spent_at: e.target.value })} />
              </Field>
              <Field label="Partenaire lié" className="col-span-2">
                <select className="field" value={form.partner_id} onChange={(e) => setForm({ ...form, partner_id: e.target.value })}>
                  <option value="">Aucun</option>
                  {partners.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </Field>
              <Field label="Note" className="col-span-2">
                <input className="field" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
              </Field>
              <Button type="submit" className="col-span-2" disabled={busy} icon={<Plus size={14} />}>
                Enregistrer la charge
              </Button>
            </form>
          </Panel>
        </div>
        )}

        <div>
          <div className="mb-8">
            <WeekPicker weeks={weeks} value={week.id} onChange={setWeek} />
          </div>
          <div className="mb-10 grid gap-4 md:grid-cols-[1fr_2fr]">
            <Stat label="Total des charges" value={money(total)} accent="crimson" hint={`${rows.length} ligne${rows.length > 1 ? "s" : ""}`} />
            <Panel>
              <p className="mb-4 text-[10px] tracking-[0.24em] text-ash uppercase">Répartition</p>
              {!byCat.length ? (
                <p className="text-sm text-ash">Aucune charge sur la période.</p>
              ) : (
                <ul className="space-y-3">
                  {byCat.map(([k, v]) => (
                    <li key={k}>
                      <button type="button" className="w-full text-left" onClick={() => setCatFilter(catFilter === k ? "" : (k as ChargeCategory))}>
                        <div className="mb-1 flex justify-between text-sm">
                          <span className={catFilter === k ? "text-gold-bright" : "text-bone"}>{chargeLabel(k)}</span>
                          <span className="tabular-nums text-ash">{money(v)}</span>
                        </div>
                        <Bar value={v} max={max} tone="crimson" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>

          <h2 className="rule-title mb-6">{catFilter ? chargeLabel(catFilter) : "Journal des charges"}</h2>
          {!list.length ? (
            <Empty title="Aucune charge">Les charges saisies sur cette période apparaîtront ici.</Empty>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-line/70 bg-coal/50">
              <table className="table-orbit min-w-[760px]">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Libellé</th>
                    <th>Catégorie</th>
                    <th>Fournisseur</th>
                    <th>Saisie par</th>
                    <th className="text-right">Montant</th>
                    <th className="w-10" />
                  </tr>
                </thead>
                <tbody>
                  {list.map((c) => (
                    <tr key={c.id}>
                      <td className="whitespace-nowrap text-ash">{dateFr(c.spent_at)}</td>
                      <td>
                        <p className="text-bone">{c.label}</p>
                        {c.note && <p className="text-xs text-ash">{c.note}</p>}
                      </td>
                      <td className="text-ash">{chargeLabel(c.category)}</td>
                      <td className="text-ash">
                        {c.supplier ?? "—"}
                        {c.partner_id && <span className="ml-2 text-xs text-gold/80">{partnerName(c.partner_id)}</span>}
                      </td>
                      <td className="text-ash">{staff[c.employee_id ?? ""] ?? "—"}</td>
                      <td className="text-right font-display text-[13px] text-crimson">−{money(c.amount)}</td>
                      <td>
                        {(can(me, "charges_toutes") || (can(me, "charges_supprimer") && c.employee_id === me.id)) && (
                          <button type="button" className="rounded-full p-1.5 text-ash transition-colors hover:text-crimson" onClick={() => remove(c)} aria-label={`Supprimer ${c.label}`}>
                            <Trash size={15} weight="light" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
