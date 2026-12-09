"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { PAYMENTS, SOURCES, chargeLabel } from "@/lib/catalog";
import { dateFr, errMsg, isoRange, money, periodRange, toInputDate } from "@/lib/format";
import { fetchAll } from "@/lib/fetch-all";
import type { Charge, Payment, SaleSource, SalaryPayment } from "@/lib/types";
import { Empty, PageHeader, PeriodPicker, cx, useToast } from "@/components/ui";

type SaleLite = { created_at: string; total: number; source: SaleSource; payment_method: Payment };
type Entry = { date: string; label: string; kind: string; inAmt: number; outAmt: number };

const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

/* Plaque de métal brossé */
function Plate({
  finish,
  label,
  value,
  foot,
  big,
  className,
}: {
  finish: "gold" | "steel" | "black" | "crimson";
  label: string;
  value: string;
  foot?: React.ReactNode;
  big?: boolean;
  className?: string;
}) {
  return (
    <div className={cx("rounded-[1.6rem] p-[3px]", finish === "black" ? "bg-gradient-to-br from-gold/60 via-gold-deep/30 to-gold/50" : "bg-gradient-to-br from-white/40 via-white/5 to-white/25", className)}>
      <div
        className={cx(
          `metal-${finish}`,
          "relative flex h-full flex-col justify-between overflow-hidden rounded-[calc(1.6rem-3px)] p-6 md:p-7 shadow-[inset_0_1px_0_rgba(255,255,255,0.45),inset_0_-1px_0_rgba(0,0,0,0.4)]",
        )}
      >
        {/* vis de fixation */}
        {["left-3 top-3", "right-3 top-3", "left-3 bottom-3", "right-3 bottom-3"].map((pos) => (
          <span key={pos} className={cx("absolute size-2 rounded-full bg-[radial-gradient(circle_at_35%_35%,rgba(255,255,255,0.7),rgba(0,0,0,0.45))]", pos)} />
        ))}
        <p className="engraved text-[10px] font-medium tracking-[0.34em] uppercase opacity-75">{label}</p>
        <p className={cx("engraved font-display tracking-wide", big ? "mt-10 text-[clamp(30px,4.2vw,56px)] leading-none" : "mt-6 text-[clamp(20px,2vw,28px)]")}>{value}</p>
        {foot && <div className="engraved mt-4 text-xs opacity-80">{foot}</div>}
      </div>
    </div>
  );
}

function MonthlyChart({ data }: { data: { key: string; label: string; inAmt: number; outAmt: number }[] }) {
  const W = 760;
  const H = 240;
  const pad = { l: 8, r: 8, t: 16, b: 28 };
  const max = Math.max(1, ...data.map((d) => Math.max(d.inAmt, d.outAmt)));
  const slot = (W - pad.l - pad.r) / data.length;
  const bw = Math.min(16, slot / 3.2);
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / max);
  const net = data.map((d, i) => `${pad.l + slot * i + slot / 2},${y(Math.max(0, d.inAmt - d.outAmt))}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Entrées et sorties sur 12 mois">
      <defs>
        <linearGradient id="bar-in" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f2dfa6" />
          <stop offset="1" stopColor="#9b7a39" />
        </linearGradient>
        <linearGradient id="bar-out" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e0485c" />
          <stop offset="1" stopColor="#6e1020" />
        </linearGradient>
      </defs>
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <line key={f} x1={pad.l} x2={W - pad.r} y1={y(max * f)} y2={y(max * f)} stroke="#2b261e" strokeDasharray="2 4" />
      ))}
      {data.map((d, i) => {
        const cxm = pad.l + slot * i + slot / 2;
        return (
          <g key={d.key}>
            <title>{`${d.label} · entrées ${money(d.inAmt)} · sorties ${money(d.outAmt)}`}</title>
            <rect x={cxm - bw - 2} y={y(d.inAmt)} width={bw} height={Math.max(0, H - pad.b - y(d.inAmt))} rx={3} fill="url(#bar-in)" />
            <rect x={cxm + 2} y={y(d.outAmt)} width={bw} height={Math.max(0, H - pad.b - y(d.outAmt))} rx={3} fill="url(#bar-out)" />
            <text x={cxm} y={H - 8} textAnchor="middle" fontSize="10" fill="#8e877b">
              {d.label}
            </text>
          </g>
        );
      })}
      <polyline points={net} fill="none" stroke="#ede6d4" strokeWidth="1" strokeDasharray="3 3" opacity="0.6" />
    </svg>
  );
}

export function ComptaClient() {
  const toast = useToast();
  const [range, setRange] = useState(periodRange("mois"));
  const [sales, setSales] = useState<SaleLite[]>([]);
  const [charges, setCharges] = useState<Charge[]>([]);
  const [salaries, setSalaries] = useState<SalaryPayment[]>([]);
  const [year, setYear] = useState<{ sales: SaleLite[]; charges: Charge[]; salaries: SalaryPayment[] }>({ sales: [], charges: [], salaries: [] });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const sb = createClient();
    const r = isoRange(range.from, range.to);
    const now = new Date();
    const y0 = new Date(now.getFullYear(), now.getMonth() - 11, 1);
    const yr = isoRange(toInputDate(y0), toInputDate(new Date(now.getFullYear(), now.getMonth() + 1, 0)));
    try {
      const salesQ = (gte: string, lte: string) =>
        fetchAll<SaleLite>((a, b) => sb.from("sales").select("created_at, total, source, payment_method").eq("voided", false).gte("created_at", gte).lte("created_at", lte).range(a, b));
      const chargesQ = (from: string, to: string) =>
        fetchAll<Charge>((a, b) => sb.from("charges").select("*").gte("spent_at", from).lte("spent_at", to).range(a, b));
      const salQ = (gte: string, lte: string) =>
        fetchAll<SalaryPayment>((a, b) => sb.from("salary_payments").select("*").gte("paid_at", gte).lte("paid_at", lte).range(a, b));
      const [s, c, p, ys, yc, yp] = await Promise.all([
        salesQ(r.gte, r.lte),
        chargesQ(range.from, range.to),
        salQ(r.gte, r.lte),
        salesQ(yr.gte, yr.lte),
        chargesQ(toInputDate(y0), toInputDate(new Date(now.getFullYear(), now.getMonth() + 1, 0))),
        salQ(yr.gte, yr.lte),
      ]);
      setSales(s);
      setCharges(c);
      setSalaries(p);
      setYear({ sales: ys, charges: yc, salaries: yp });
    } catch (e) {
      toast(errMsg(e), "err");
    }
    setLoading(false);
  }, [range, toast]);
  useEffect(() => {
    load();
  }, [load]);

  const totalIn = sales.reduce((t, s) => t + Number(s.total), 0);
  const totalCharges = charges.reduce((t, c) => t + Number(c.amount), 0);
  const totalSalaries = salaries.reduce((t, s) => t + Number(s.amount), 0);
  const totalOut = totalCharges + totalSalaries;
  const net = totalIn - totalOut;
  const margin = totalIn > 0 ? (net / totalIn) * 100 : 0;

  const bySource = (Object.keys(SOURCES) as SaleSource[]).map((k) => ({
    label: SOURCES[k],
    value: sales.filter((s) => s.source === k).reduce((t, s) => t + Number(s.total), 0),
  }));
  const outBreakdown = useMemo(() => {
    const m = new Map<string, number>();
    charges.forEach((c) => m.set(chargeLabel(c.category), (m.get(chargeLabel(c.category)) ?? 0) + Number(c.amount)));
    if (totalSalaries) m.set("Salaires", totalSalaries);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [charges, totalSalaries]);

  // Trésorerie par moyen de paiement (salaires comptés en banque)
  const treasury = (Object.keys(PAYMENTS) as Payment[]).map((k) => {
    const inn = sales.filter((s) => s.payment_method === k).reduce((t, s) => t + Number(s.total), 0);
    const out = charges.filter((c) => c.payment_method === k).reduce((t, c) => t + Number(c.amount), 0) + (k === "banque" ? totalSalaries : 0);
    return { key: k, label: PAYMENTS[k], inn, out, net: inn - out };
  });

  const monthly = useMemo(() => {
    const now = new Date();
    return Array.from({ length: 12 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      const same = (iso: string) => {
        const x = new Date(iso);
        return x.getFullYear() === d.getFullYear() && x.getMonth() === d.getMonth();
      };
      const sameDate = (ymd: string) => {
        const [yy, mm] = ymd.split("-").map(Number);
        return yy === d.getFullYear() && mm - 1 === d.getMonth();
      };
      return {
        key,
        label: MONTHS[d.getMonth()],
        inAmt: year.sales.filter((s) => same(s.created_at)).reduce((t, s) => t + Number(s.total), 0),
        outAmt:
          year.charges.filter((c) => sameDate(c.spent_at)).reduce((t, c) => t + Number(c.amount), 0) +
          year.salaries.filter((s) => same(s.paid_at)).reduce((t, s) => t + Number(s.amount), 0),
      };
    });
  }, [year]);

  // Grand livre : ventes regroupées par jour et origine, charges et salaires à la ligne
  const ledger = useMemo(() => {
    const entries: Entry[] = [];
    const daily = new Map<string, number>();
    sales.forEach((s) => {
      const k = `${toInputDate(new Date(s.created_at))}|${s.source}`;
      daily.set(k, (daily.get(k) ?? 0) + Number(s.total));
    });
    daily.forEach((v, k) => {
      const [date, src] = k.split("|");
      entries.push({ date, label: `Ventes ${SOURCES[src as SaleSource].toLowerCase()}`, kind: "Recette", inAmt: v, outAmt: 0 });
    });
    charges.forEach((c) => entries.push({ date: c.spent_at, label: c.label, kind: chargeLabel(c.category), inAmt: 0, outAmt: Number(c.amount) }));
    salaries.forEach((s) => entries.push({ date: toInputDate(new Date(s.paid_at)), label: "Versement de salaire", kind: "Salaires", inAmt: 0, outAmt: Number(s.amount) }));
    entries.sort((a, b) => a.date.localeCompare(b.date) || b.inAmt - a.inAmt);
    let bal = 0;
    return entries.map((e) => ({ ...e, balance: (bal += e.inAmt - e.outAmt) })).reverse();
  }, [sales, charges, salaries]);

  const maxOut = outBreakdown[0]?.[1] ?? 0;
  const maxSource = Math.max(0, ...bySource.map((b) => b.value));

  return (
    <>
      <PageHeader title="Comptabilité" subtitle="Toutes les entrées et sorties du club. Ventes annulées exclues." />
      <div className="mb-10">
        <PeriodPicker from={range.from} to={range.to} onChange={setRange} presets={["semaine", "mois", "mois_prec", "annee"]} />
      </div>

      {/* Plaques */}
      <section className={cx("mb-14 grid gap-5 md:grid-cols-4 md:grid-rows-2 transition-opacity duration-500", loading && "opacity-60")}>
        <Plate
          finish={net >= 0 ? "gold" : "crimson"}
          big
          label="Résultat net"
          value={money(net)}
          foot={
            <span>
              Marge {margin.toFixed(1)} % · du {dateFr(range.from)} au {dateFr(range.to)}
            </span>
          }
          className="md:col-span-2 md:row-span-2"
        />
        <Plate finish="steel" label="Entrées" value={money(totalIn)} foot={`${sales.length} vente${sales.length > 1 ? "s" : ""}`} className="md:col-span-2" />
        <Plate finish="black" label="Charges" value={money(totalCharges)} foot={`${charges.length} ligne${charges.length > 1 ? "s" : ""}`} />
        <Plate finish="black" label="Salaires" value={money(totalSalaries)} foot={`${salaries.length} versement${salaries.length > 1 ? "s" : ""}`} />
      </section>

      {/* Détail */}
      <section className="mb-14 grid gap-10 lg:grid-cols-3">
        <div>
          <h2 className="rule-title mb-6">Entrées</h2>
          <ul className="space-y-4">
            {bySource.map((b) => (
              <li key={b.label}>
                <div className="mb-1.5 flex justify-between text-sm">
                  <span className="text-bone">{b.label}</span>
                  <span className="tabular-nums text-gold-bright">{money(b.value)}</span>
                </div>
                <div className="h-1 overflow-hidden rounded-full bg-white/5">
                  <div className="h-full rounded-full bg-gradient-to-r from-gold-deep to-gold-bright" style={{ width: `${maxSource ? (b.value / maxSource) * 100 : 0}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="rule-title mb-6">Sorties</h2>
          {!outBreakdown.length ? (
            <p className="text-sm text-ash">Aucune sortie sur la période.</p>
          ) : (
            <ul className="space-y-4">
              {outBreakdown.map(([k, v]) => (
                <li key={k}>
                  <div className="mb-1.5 flex justify-between text-sm">
                    <span className="text-bone">{k}</span>
                    <span className="tabular-nums text-crimson">−{money(v)}</span>
                  </div>
                  <div className="h-1 overflow-hidden rounded-full bg-white/5">
                    <div className="h-full rounded-full bg-gradient-to-r from-crimson-deep to-crimson" style={{ width: `${maxOut ? (v / maxOut) * 100 : 0}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <h2 className="rule-title mb-6">Trésorerie</h2>
          <div className="space-y-3">
            {treasury.map((t) => (
              <div key={t.key} className="rounded-2xl border border-line bg-coal/60 p-4">
                <div className="flex items-baseline justify-between">
                  <span className="font-display text-[11px] tracking-[0.24em] text-gold uppercase">{t.label}</span>
                  <span className={cx("font-display text-lg", t.net >= 0 ? "text-bone" : "text-crimson")}>{money(t.net)}</span>
                </div>
                <div className="mt-2 flex justify-between text-xs text-ash">
                  <span>+ {money(t.inn)}</span>
                  <span>− {money(t.out)}</span>
                </div>
              </div>
            ))}
            <p className="text-xs text-ash">Les salaires sont comptés en banque.</p>
          </div>
        </div>
      </section>

      <section className="mb-14">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <h2 className="rule-title mb-0 flex-1">12 derniers mois</h2>
          <div className="flex items-center gap-5 text-xs text-ash">
            <span className="flex items-center gap-2"><span className="size-2.5 rounded-sm bg-gold" /> Entrées</span>
            <span className="flex items-center gap-2"><span className="size-2.5 rounded-sm bg-crimson" /> Sorties</span>
            <span className="flex items-center gap-2"><span className="h-px w-4 border-t border-dashed border-bone" /> Résultat</span>
          </div>
        </div>
        <div className="bezel">
          <div className="bezel-core p-4 md:p-6">
            <MonthlyChart data={monthly} />
          </div>
        </div>
      </section>

      <section>
        <h2 className="rule-title mb-6">Grand livre</h2>
        {!ledger.length ? (
          <Empty title="Aucune écriture">Aucune entrée ni sortie sur la période.</Empty>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-gold/20 bg-coal/50">
            <table className="table-orbit min-w-[760px]">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Libellé</th>
                  <th>Poste</th>
                  <th className="text-right">Entrée</th>
                  <th className="text-right">Sortie</th>
                  <th className="text-right">Solde</th>
                </tr>
              </thead>
              <tbody>
                {ledger.map((e, i) => (
                  <tr key={i}>
                    <td className="whitespace-nowrap text-ash">{dateFr(e.date)}</td>
                    <td className="text-bone">{e.label}</td>
                    <td className="text-ash">{e.kind}</td>
                    <td className="text-right tabular-nums text-gold-bright">{e.inAmt ? money(e.inAmt) : ""}</td>
                    <td className="text-right tabular-nums text-crimson">{e.outAmt ? `−${money(e.outAmt)}` : ""}</td>
                    <td className={cx("text-right font-display text-[12px]", e.balance >= 0 ? "text-bone" : "text-crimson")}>{money(e.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
