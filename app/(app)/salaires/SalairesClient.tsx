"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { deleteSalary, paySalary, payrollData, type PeriodRef } from "./actions";
import { dateFr, dateShort, money, num } from "@/lib/format";
import type { SalaryPayment } from "@/lib/types";
import { BRACKETS, PRIME_LOCK_LABEL, type PayLine } from "@/lib/payroll";
import { Badge, Bar, Button, Empty, Field, Modal, PageHeader, Stat, useToast, useConfirm } from "@/components/ui";

type Row = {
  line: PayLine;
  revenue: number;
  bracket: PayLine["bracket"];
  prime: number;
  salary: number;
  due: number;
  paid: number;
  remaining: number;
};

type Data = { closed: boolean; period_start: string; period_end: string; result: number; lines: PayLine[]; payments: SalaryPayment[] };

const isOrigin = (iso: string) => new Date(iso).getTime() <= 0;
const refLabel = (c: PeriodRef) =>
  isOrigin(c.period_start) ? `Clôture du ${dateShort(c.period_end)}` : `${dateShort(c.period_start)} → ${dateShort(c.period_end)}`;

export function SalairesClient({ closings, canPay }: { closings: PeriodRef[]; canPay: boolean }) {
  const toast = useToast();
  const ask = useConfirm();
  const [sel, setSel] = useState<string>(closings[0]?.id ?? "");
  const [data, setData] = useState<Data | null>(null);
  const [showInactive, setShowInactive] = useState(false);
  const [paying, setPaying] = useState<Row | null>(null);
  const [bonus, setBonus] = useState(0);
  const [amount, setAmount] = useState(0);
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    const res = await payrollData(sel || null);
    if (!res.ok) return toast(res.error, "err");
    setData(res.data);
  }, [sel, toast]);
  useEffect(() => {
    load();
  }, [load]);

  const payments = useMemo(() => data?.payments ?? [], [data]);

  const rows: Row[] = useMemo(() => {
    return (data?.lines ?? [])
      .filter((l) => showInactive || l.active)
      .map((l) => {
        const due = l.salary + l.prime;
        const paid = payments.filter((x) => x.employee_id === l.id).reduce((t, x) => t + Number(x.amount), 0);
        return { line: l, revenue: l.revenue, bracket: l.bracket, prime: l.prime, salary: l.salary, due, paid, remaining: Math.max(0, due - paid) };
      });
  }, [data, payments, showInactive]);

  const totalRevenue = rows.reduce((t, r) => t + r.revenue, 0);
  const totalDue = rows.reduce((t, r) => t + r.due, 0);
  const totalPaid = rows.reduce((t, r) => t + r.paid, 0);
  const maxRevenue = Math.max(0, ...rows.map((r) => r.revenue));
  const names = Object.fromEntries((data?.lines ?? []).map((l) => [l.id, l.name]));

  function openPay(r: Row) {
    setPaying(r);
    setBonus(0);
    setAmount(Math.round(r.remaining * 100) / 100);
    setNote("");
  }

  async function pay() {
    if (!paying || !sel) return;
    const res = await paySalary({
      closing_id: sel,
      employee_id: paying.line.id,
      sales_total: paying.revenue,
      commission: paying.prime,
      base: paying.salary,
      bonus,
      amount: amount + bonus,
      note: note.trim() || null,
    });
    if (!res.ok) return toast(res.error, "err");
    toast(`Salaire versé à ${paying.line.name} · ${money(amount + bonus)}`);
    setPaying(null);
    load();
  }

  async function cancelPayment(x: SalaryPayment) {
    if (!(await ask(`Supprimer le versement de ${money(x.amount)} à ${names[x.employee_id] ?? "cet employé"} ?`, { title: "Supprimer le versement", confirmLabel: "Supprimer", danger: true }))) return;
    const res = await deleteSalary(x.id);
    if (!res.ok) return toast(res.error, "err");
    load();
  }

  return (
    <>
      <PageHeader
        title="Salaires"
        subtitle="Paie de chaque semaine de Compta, du lundi à la clôture du dimanche soir : salaire du palier de score social + prime si elle est débloquée. Les versements se font sur une semaine clôturée."
      />
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <Field label="Semaine" className="w-full sm:w-72">
          <select className="field" value={sel} onChange={(e) => setSel(e.target.value)}>
            <option value="">Semaine en cours (non clôturée)</option>
            {closings.map((c) => (
              <option key={c.id} value={c.id}>{refLabel(c)}</option>
            ))}
          </select>
        </Field>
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

      <h2 className="rule-title mb-6">
        Fiches de paie ·{" "}
        {data ? (data.closed ? `clôture du ${dateFr(data.period_end)}` : "semaine en cours") : "…"}
      </h2>
      {data && !data.closed && (
        <p className="mb-5 rounded-2xl border border-gold/20 bg-gold/[0.04] px-4 py-3 text-sm text-ash">
          Montants provisoires : ils évoluent jusqu&apos;à la clôture du dimanche soir (page Comptabilité). Les salaires se versent une fois la semaine clôturée.
        </p>
      )}
      {data && data.result <= 0 && (
        <p className="mb-5 text-sm text-crimson/90">L&apos;Orbit n&apos;est pas en positif sur cette semaine : les primes sont bloquées.</p>
      )}
      {!data ? (
        <p className="py-10 text-center text-sm text-ash">Chargement…</p>
      ) : !rows.length ? (
        <Empty title="Aucun employé">Ajoutez des employés depuis la page Équipe.</Empty>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line/70 bg-coal/50">
          <table className="table-orbit min-w-[980px]">
            <thead>
              <tr>
                <th>Employé</th>
                <th className="w-[22%]">Chiffre réalisé</th>
                <th className="text-right">Salaire</th>
                <th className="text-right">Prime</th>
                <th className="text-right">Salaire dû</th>
                <th className="text-right">Versé</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.line.id} className={r.line.active ? "" : "opacity-55"}>
                  <td>
                    <p className="text-bone">{r.line.name}</p>
                    <p className="text-xs text-ash">
                      {num(r.line.sc)} SC · {r.bracket.label}
                    </p>
                  </td>
                  <td>
                    <p className="mb-1.5 font-display text-[13px] text-gold-bright">{money(r.revenue)}</p>
                    <Bar value={r.revenue} max={maxRevenue} />
                  </td>
                  <td className="text-right tabular-nums text-ash">{money(r.salary)}</td>
                  <td className="text-right tabular-nums text-ash">
                    {r.line.primeLocked ? (
                      <span className="text-xs text-crimson/80" title={PRIME_LOCK_LABEL[r.line.primeLocked]}>
                        Bloquée · {r.line.primeLocked === "orbit" ? "Orbit négatif" : "chiffre < salaire"}
                      </span>
                    ) : (
                      <>
                        {money(r.prime)} <span className="text-[11px] text-gold/70">{num(r.bracket.primePct)} %</span>
                      </>
                    )}
                  </td>
                  <td className="text-right font-display text-[13px] text-bone">{money(r.due)}</td>
                  <td className="text-right">
                    {r.paid > 0 ? <Badge tone={r.remaining > 0 ? "gold" : "jade"}>{money(r.paid)}</Badge> : <span className="text-ash">—</span>}
                  </td>
                  <td className="text-right">
                    {!canPay ? (
                      <span className="text-xs text-ash">—</span>
                    ) : data.closed ? (
                      <Button size="sm" variant={r.remaining > 0 ? "gold" : "ghost"} onClick={() => openPay(r)}>
                        {r.remaining > 0 ? `Verser ${money(r.remaining)}` : "Bonus"}
                      </Button>
                    ) : (
                      <span className="text-xs text-ash">Après clôture</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2 className="rule-title mb-6 mt-14">Grille de paie</h2>
      <div className="overflow-x-auto rounded-2xl border border-line/70 bg-coal/50">
        <table className="table-orbit min-w-[620px]">
          <thead>
            <tr>
              <th>Score social</th>
              <th className="text-right">Salaire / semaine</th>
              <th className="text-right">Prime sur le chiffre</th>
              <th className="text-right">Employés</th>
            </tr>
          </thead>
          <tbody>
            {BRACKETS.map((b) => (
              <tr key={b.label}>
                <td className="text-bone">{b.label}</td>
                <td className="text-right tabular-nums text-ash">
                  {money(b.salaryMin)} → {money(b.salaryMax)}
                </td>
                <td className="text-right font-display text-[13px] text-gold-bright">{num(b.primePct)} %</td>
                <td className="text-right tabular-nums text-ash">{rows.filter((r) => r.bracket === b).length || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-ash">
        Le salaire suit la position du score dans son palier (bas du palier = minimum, haut = maximum). Une semaine = du lundi à la clôture du dimanche soir. La prime n&apos;est débloquée que si L&apos;Orbit est en positif sur la semaine (chiffre − charges − salaires) et que le chiffre de l&apos;employé dépasse son salaire.
      </p>

      {payments.length > 0 && (
        <>
          <h2 className="rule-title mb-6 mt-14">Versements de la semaine</h2>
          <div className="overflow-x-auto rounded-2xl border border-line/70 bg-coal/50">
            <table className="table-orbit min-w-[720px]">
              <thead>
                <tr>
                  <th>Versé le</th>
                  <th>Employé</th>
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
                      {Number(x.bonus) > 0 && <span className="mr-2 text-jade">dont bonus {money(x.bonus)}</span>}
                      {x.note}
                    </td>
                    <td className="text-right font-display text-[13px] text-gold-bright">{money(x.amount)}</td>
                    <td>
                      {canPay && (
                        <button type="button" className="text-xs text-ash hover:text-crimson" onClick={() => cancelPayment(x)}>
                          Suppr.
                        </button>
                      )}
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
              <p className="text-bone">{paying.line.name}</p>
              <div className="mt-3 grid grid-cols-2 gap-y-1.5 text-ash">
                <span>Chiffre réalisé</span>
                <span className="text-right text-bone">{money(paying.revenue)}</span>
                <span>Salaire · {num(paying.line.sc)} SC</span>
                <span className="text-right">{money(paying.salary)}</span>
                <span>Prime {num(paying.bracket.primePct)} %</span>
                <span className="text-right">{paying.line.primeLocked ? "Bloquée" : money(paying.prime)}</span>
                <span>Déjà versé</span>
                <span className="text-right">{money(paying.paid)}</span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Montant (N$)">
                <input type="number" min={0} step="0.01" className="field" value={amount} onChange={(e) => setAmount(Number(e.target.value) || 0)} />
              </Field>
              <Field label="Bonus exceptionnel (N$)">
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
