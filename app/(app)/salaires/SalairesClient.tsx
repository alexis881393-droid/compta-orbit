"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { dateFr, errMsg, isoRange, money, num, periodRange } from "@/lib/format";
import { fetchAll } from "@/lib/fetch-all";
import type { Grade, Profile, SalaryPayment } from "@/lib/types";
import { Badge, Bar, Button, Empty, Field, Modal, PageHeader, PeriodPicker, Stat, useToast } from "@/components/ui";

type Row = {
  p: Profile & { grade: Grade | null };
  count: number;
  revenue: number;
  commission: number;
  base: number;
  due: number;
  paid: number;
  remaining: number;
};

export function SalairesClient() {
  const toast = useToast();
  const [range, setRange] = useState(periodRange("semaine"));
  const [staff, setStaff] = useState<(Profile & { grade: Grade | null })[]>([]);
  const [sales, setSales] = useState<{ employee_id: string; total: number }[]>([]);
  const [payments, setPayments] = useState<SalaryPayment[]>([]);
  const [showInactive, setShowInactive] = useState(false);
  const [paying, setPaying] = useState<Row | null>(null);
  const [bonus, setBonus] = useState(0);
  const [amount, setAmount] = useState(0);
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    const sb = createClient();
    const r = isoRange(range.from, range.to);
    try {
      const [{ data: profiles }, s, { data: pay }] = await Promise.all([
        sb.from("profiles").select("*, grade:grades(*)").order("full_name"),
        fetchAll<{ employee_id: string; total: number }>((a, b) =>
          sb.from("sales").select("employee_id, total").eq("voided", false).gte("created_at", r.gte).lte("created_at", r.lte).range(a, b),
        ),
        sb.from("salary_payments").select("*").lte("period_start", range.to).gte("period_end", range.from).order("paid_at", { ascending: false }),
      ]);
      setStaff((profiles ?? []) as (Profile & { grade: Grade | null })[]);
      setSales(s);
      setPayments((pay ?? []) as SalaryPayment[]);
    } catch (e) {
      toast(errMsg(e), "err");
    }
  }, [range, toast]);
  useEffect(() => {
    load();
  }, [load]);

  const rows: Row[] = useMemo(() => {
    return staff
      .filter((p) => showInactive || p.active)
      .map((p) => {
        const mine = sales.filter((s) => s.employee_id === p.id);
        const revenue = mine.reduce((t, s) => t + Number(s.total), 0);
        const pct = Number(p.grade?.commission_pct ?? 0);
        const commission = Math.round(revenue * pct) / 100;
        const base = Number(p.grade?.base_salary ?? 0);
        const due = base + commission;
        const paid = payments.filter((x) => x.employee_id === p.id).reduce((t, x) => t + Number(x.amount), 0);
        return { p, count: mine.length, revenue, commission, base, due, paid, remaining: Math.max(0, due - paid) };
      })
      .sort((a, b) => b.revenue - a.revenue);
  }, [staff, sales, payments, showInactive]);

  const totalRevenue = rows.reduce((t, r) => t + r.revenue, 0);
  const totalDue = rows.reduce((t, r) => t + r.due, 0);
  const totalPaid = rows.reduce((t, r) => t + r.paid, 0);
  const maxRevenue = Math.max(0, ...rows.map((r) => r.revenue));
  const names = Object.fromEntries(staff.map((s) => [s.id, s.full_name]));

  function openPay(r: Row) {
    setPaying(r);
    setBonus(0);
    setAmount(Math.round(r.remaining * 100) / 100);
    setNote("");
  }

  async function pay() {
    if (!paying) return;
    const { error } = await createClient()
      .from("salary_payments")
      .insert({
        employee_id: paying.p.id,
        period_start: range.from,
        period_end: range.to,
        sales_total: paying.revenue,
        commission: paying.commission,
        base: paying.base,
        bonus,
        amount: amount + bonus,
        note: note.trim() || null,
      });
    if (error) return toast(errMsg(error), "err");
    toast(`Salaire versé à ${paying.p.full_name} · ${money(amount + bonus)}`);
    setPaying(null);
    load();
  }

  async function cancelPayment(x: SalaryPayment) {
    if (!confirm(`Supprimer le versement de ${money(x.amount)} à ${names[x.employee_id]} ?`)) return;
    const { error } = await createClient().from("salary_payments").delete().eq("id", x.id);
    if (error) return toast(errMsg(error), "err");
    load();
  }

  return (
    <>
      <PageHeader
        title="Salaires"
        subtitle="Chiffre réalisé par chaque employé et salaire dû : fixe du grade + commission sur ses ventes. Les taux se règlent dans Réglages › Grades."
      />
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <PeriodPicker from={range.from} to={range.to} onChange={setRange} />
        <label className="flex items-center gap-2 text-sm text-ash">
          <input type="checkbox" className="size-4 accent-[#d9c07f]" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} />
          Inclure les comptes inactifs
        </label>
      </div>

      <div className="mb-12 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="CA de l'équipe" value={money(totalRevenue)} accent="gold" />
        <Stat label="Masse salariale due" value={money(totalDue)} />
        <Stat label="Déjà versé" value={money(totalPaid)} accent="jade" />
        <Stat label="Reste à verser" value={money(Math.max(0, totalDue - totalPaid))} accent="crimson" />
      </div>

      <h2 className="rule-title mb-6">Fiches de paie · {dateFr(range.from)} → {dateFr(range.to)}</h2>
      {!rows.length ? (
        <Empty title="Aucun employé">Ajoutez des employés depuis la page Équipe.</Empty>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line/70 bg-coal/50">
          <table className="table-orbit min-w-[980px]">
            <thead>
              <tr>
                <th>Employé</th>
                <th>Ventes</th>
                <th className="w-[22%]">Chiffre réalisé</th>
                <th className="text-right">Fixe</th>
                <th className="text-right">Commission</th>
                <th className="text-right">Salaire dû</th>
                <th className="text-right">Versé</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.p.id} className={r.p.active ? "" : "opacity-55"}>
                  <td>
                    <p className="text-bone">{r.p.full_name}</p>
                    <p className="text-xs text-ash">
                      {r.p.grade?.name ?? "Sans grade"} · {num(r.p.grade?.commission_pct ?? 0)} %
                    </p>
                  </td>
                  <td className="tabular-nums text-ash">{r.count}</td>
                  <td>
                    <p className="mb-1.5 font-display text-[13px] text-gold-bright">{money(r.revenue)}</p>
                    <Bar value={r.revenue} max={maxRevenue} />
                  </td>
                  <td className="text-right tabular-nums text-ash">{money(r.base)}</td>
                  <td className="text-right tabular-nums text-ash">{money(r.commission)}</td>
                  <td className="text-right font-display text-[13px] text-bone">{money(r.due)}</td>
                  <td className="text-right">
                    {r.paid > 0 ? <Badge tone={r.remaining > 0 ? "gold" : "jade"}>{money(r.paid)}</Badge> : <span className="text-ash">—</span>}
                  </td>
                  <td className="text-right">
                    <Button size="sm" variant={r.remaining > 0 ? "gold" : "ghost"} disabled={r.due <= 0 && r.remaining <= 0} onClick={() => openPay(r)}>
                      {r.remaining > 0 ? `Verser ${money(r.remaining)}` : "Prime"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {payments.length > 0 && (
        <>
          <h2 className="rule-title mb-6 mt-14">Versements de la période</h2>
          <div className="overflow-x-auto rounded-2xl border border-line/70 bg-coal/50">
            <table className="table-orbit min-w-[720px]">
              <thead>
                <tr>
                  <th>Versé le</th>
                  <th>Employé</th>
                  <th>Période</th>
                  <th>Note</th>
                  <th className="text-right">Montant</th>
                  <th className="w-10" />
                </tr>
              </thead>
              <tbody>
                {payments.map((x) => (
                  <tr key={x.id}>
                    <td className="text-ash">{dateFr(x.paid_at)}</td>
                    <td className="text-bone">{names[x.employee_id] ?? "—"}</td>
                    <td className="text-ash">
                      {dateFr(x.period_start)} → {dateFr(x.period_end)}
                    </td>
                    <td className="text-ash">
                      {Number(x.bonus) > 0 && <span className="mr-2 text-jade">dont prime {money(x.bonus)}</span>}
                      {x.note}
                    </td>
                    <td className="text-right font-display text-[13px] text-gold-bright">{money(x.amount)}</td>
                    <td>
                      <button type="button" className="text-xs text-ash hover:text-crimson" onClick={() => cancelPayment(x)}>
                        Suppr.
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <Modal open={!!paying} onClose={() => setPaying(null)} title="Verser un salaire">
        {paying && (
          <div className="space-y-5">
            <div className="rounded-2xl border border-line bg-ink/50 p-4 text-sm">
              <p className="text-bone">{paying.p.full_name}</p>
              <div className="mt-3 grid grid-cols-2 gap-y-1.5 text-ash">
                <span>Chiffre réalisé</span>
                <span className="text-right text-bone">{money(paying.revenue)}</span>
                <span>Fixe</span>
                <span className="text-right">{money(paying.base)}</span>
                <span>Commission {num(paying.p.grade?.commission_pct ?? 0)} %</span>
                <span className="text-right">{money(paying.commission)}</span>
                <span>Déjà versé</span>
                <span className="text-right">{money(paying.paid)}</span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Montant (N$)">
                <input type="number" min={0} step="0.01" className="field" value={amount} onChange={(e) => setAmount(Number(e.target.value) || 0)} />
              </Field>
              <Field label="Prime (N$)">
                <input type="number" min={0} step="0.01" className="field" value={bonus} onChange={(e) => setBonus(Number(e.target.value) || 0)} />
              </Field>
              <Field label="Note" className="col-span-2">
                <input className="field" value={note} onChange={(e) => setNote(e.target.value)} />
              </Field>
            </div>
            <div className="flex items-center justify-between border-t border-line pt-5">
              <span className="font-display text-2xl text-gilded">{money(amount + bonus)}</span>
              <div className="flex gap-3">
                <Button variant="ghost" onClick={() => setPaying(null)}>Fermer</Button>
                <Button onClick={pay} disabled={amount + bonus <= 0}>Confirmer le versement</Button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
