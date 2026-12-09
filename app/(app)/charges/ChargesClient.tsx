"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Trash } from "@phosphor-icons/react";
import { createClient } from "@/lib/supabase/client";
import { CHARGE_CATEGORIES, PAYMENTS, chargeLabel } from "@/lib/catalog";
import { dateFr, errMsg, money, periodRange, toInputDate } from "@/lib/format";
import { fetchAll } from "@/lib/fetch-all";
import type { Charge, ChargeCategory, Me, Partner, Payment } from "@/lib/types";
import { Bar, Button, Empty, Field, PageHeader, Panel, PeriodPicker, Segmented, Stat, useToast } from "@/components/ui";

const blank = () => ({
  label: "",
  category: "stock_bar" as ChargeCategory,
  amount: "",
  spent_at: toInputDate(new Date()),
  supplier: "",
  partner_id: "",
  payment_method: "banque" as Payment,
  note: "",
});

export function ChargesClient({ me, partners, staff }: { me: Me; partners: Partner[]; staff: Record<string, string> }) {
  const toast = useToast();
  const [range, setRange] = useState(periodRange("mois"));
  const [rows, setRows] = useState<Charge[]>([]);
  const [catFilter, setCatFilter] = useState<ChargeCategory | "">("");
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const sb = createClient();
    try {
      const data = await fetchAll<Charge>((a, b) =>
        sb.from("charges").select("*").gte("spent_at", range.from).lte("spent_at", range.to).order("spent_at", { ascending: false }).order("created_at", { ascending: false }).range(a, b),
      );
      setRows(data);
    } catch (e) {
      toast(errMsg(e), "err");
    }
  }, [range, toast]);
  useEffect(() => {
    load();
  }, [load]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const amount = Number(form.amount);
    if (!(amount > 0)) return toast("Indiquez un montant supérieur à 0.", "err");
    setBusy(true);
    const { error } = await createClient()
      .from("charges")
      .insert({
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
    if (error) return toast(errMsg(error), "err");
    toast(`Charge enregistrée · ${money(amount)}`);
    setForm({ ...blank(), category: form.category, spent_at: form.spent_at });
    load();
  }

  async function remove(c: Charge) {
    if (!confirm(`Supprimer la charge « ${c.label} » (${money(c.amount)}) ?`)) return;
    const { error } = await createClient().from("charges").delete().eq("id", c.id);
    if (error) return toast(errMsg(error), "err");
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

      <div className="grid gap-8 xl:grid-cols-[420px_minmax(0,1fr)]">
        <div className="space-y-8 xl:sticky xl:top-8 xl:self-start">
          <Panel>
            <h2 className="rule-title mb-6">Nouvelle charge</h2>
            <form onSubmit={add} className="grid grid-cols-2 gap-4">
              <Field label="Libellé" className="col-span-2">
                <input className="field" required value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="Livraison spiritueux, facture électricité…" />
              </Field>
              <Field label="Catégorie">
                <select className="field" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as ChargeCategory })}>
                  {CHARGE_CATEGORIES.map((c) => (
                    <option key={c.key} value={c.key}>{c.label}</option>
                  ))}
                </select>
              </Field>
              <Field label="Montant (N$)">
                <input type="number" min={0} step="0.01" inputMode="decimal" className="field" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
              </Field>
              <Field label="Date">
                <input type="date" className="field" required value={form.spent_at} onChange={(e) => setForm({ ...form, spent_at: e.target.value })} />
              </Field>
              <Field label="Fournisseur">
                <input className="field" value={form.supplier} onChange={(e) => setForm({ ...form, supplier: e.target.value })} />
              </Field>
              <Field label="Partenaire lié" className="col-span-2">
                <select className="field" value={form.partner_id} onChange={(e) => setForm({ ...form, partner_id: e.target.value })}>
                  <option value="">Aucun</option>
                  {partners.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </Field>
              <div className="col-span-2">
                <span className="label">Payé en</span>
                <Segmented<Payment>
                  value={form.payment_method}
                  onChange={(payment_method) => setForm({ ...form, payment_method })}
                  options={(Object.keys(PAYMENTS) as Payment[]).map((k) => ({ value: k, label: PAYMENTS[k] }))}
                  className="w-full [&>button]:flex-1"
                />
              </div>
              <Field label="Note" className="col-span-2">
                <input className="field" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
              </Field>
              <Button type="submit" className="col-span-2" disabled={busy} icon={<Plus size={14} />}>
                Enregistrer la charge
              </Button>
            </form>
          </Panel>
        </div>

        <div>
          <div className="mb-8">
            <PeriodPicker from={range.from} to={range.to} onChange={setRange} />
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
                        {(me.level >= 3 || c.employee_id === me.id) && (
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
