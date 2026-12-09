"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, CaretRight } from "@phosphor-icons/react";
import { ledgerData, weekSales, type SaleLite, type StaffLite } from "./actions";
import { SOURCES, chargeLabel } from "@/lib/catalog";
import { addDays, dateFr, dateShort, fromInputDate, isoRange, money, num, startOfDay, timeFr, toInputDate } from "@/lib/format";
import { payFor } from "@/lib/payroll";
import type { Charge, Sale, SaleSource } from "@/lib/types";
import { Badge, Empty, Field, PageHeader, cx, useToast } from "@/components/ui";

/** Part reversée à la holding sur le résultat final. */
const HOLDING = { name: "Trivium Capital Group", pct: 50 };

type PayLine = { id: string; name: string; sc: number; revenue: number; salary: number; prime: number; primePct: number };

type Week = {
  key: string; // lundi, "AAAA-MM-JJ"
  from: string;
  to: string;
  revenue: number;
  salesCount: number;
  charges: number;
  chargeList: Charge[];
  salaries: number;
  primes: number;
  payroll: PayLine[];
  beforePrimes: number;
  afterPrimes: number;
  holding: number;
  net: number;
  current: boolean;
};

const mondayOf = (d: Date) => {
  const x = startOfDay(d);
  return addDays(x, -((x.getDay() + 6) % 7));
};

/** Construit toutes les semaines, de la première écriture à la semaine en cours. */
function buildWeeks(sales: SaleLite[], charges: Charge[], staff: StaffLite[]): Week[] {
  const thisMonday = mondayOf(new Date());
  const firstDates = [
    ...(sales[0] ? [new Date(sales[0].created_at)] : []),
    ...(charges[0] ? [fromInputDate(charges[0].spent_at)] : []),
  ];
  const start = firstDates.length ? mondayOf(new Date(Math.min(...firstDates.map((d) => d.getTime())))) : thisMonday;

  type Acc = { revenue: number; count: number; byEmp: Map<string, number>; charges: Charge[] };
  const acc = new Map<string, Acc>();
  const get = (k: string) => {
    let a = acc.get(k);
    if (!a) acc.set(k, (a = { revenue: 0, count: 0, byEmp: new Map(), charges: [] }));
    return a;
  };
  for (const s of sales) {
    const a = get(toInputDate(mondayOf(new Date(s.created_at))));
    const t = Number(s.total);
    a.revenue += t;
    a.count += 1;
    if (s.employee_id) a.byEmp.set(s.employee_id, (a.byEmp.get(s.employee_id) ?? 0) + t);
  }
  for (const c of charges) get(toInputDate(mondayOf(fromInputDate(c.spent_at)))).charges.push(c);

  const weeks: Week[] = [];
  for (let m = start; m <= thisMonday; m = addDays(m, 7)) {
    const key = toInputDate(m);
    const to = toInputDate(addDays(m, 6));
    const a = acc.get(key) ?? { revenue: 0, count: 0, byEmp: new Map<string, number>(), charges: [] };
    // Employés payés cette semaine : embauchés avant la fin de semaine, actifs ou ayant vendu
    const payroll: PayLine[] = staff
      .filter((p) => p.hired_at <= to && (p.active || a.byEmp.has(p.id)))
      .map((p) => {
        const revenue = a.byEmp.get(p.id) ?? 0;
        const pay = payFor(p.social_score, revenue);
        return { id: p.id, name: p.full_name, sc: p.social_score, revenue, salary: pay.salary, prime: pay.prime, primePct: pay.bracket.primePct };
      })
      .sort((x, y) => y.revenue - x.revenue || x.name.localeCompare(y.name));
    const chargesTotal = a.charges.reduce((t, c) => t + Number(c.amount), 0);
    const salaries = payroll.reduce((t, p) => t + p.salary, 0);
    const primes = payroll.reduce((t, p) => t + p.prime, 0);
    const beforePrimes = a.revenue - chargesTotal - salaries;
    const afterPrimes = beforePrimes - primes;
    const holding = afterPrimes > 0 ? Math.round(afterPrimes * HOLDING.pct) / 100 : 0;
    weeks.push({
      key,
      from: key,
      to,
      revenue: a.revenue,
      salesCount: a.count,
      charges: chargesTotal,
      chargeList: a.charges,
      salaries,
      primes,
      payroll,
      beforePrimes,
      afterPrimes,
      holding,
      net: afterPrimes - holding,
      current: key === toInputDate(thisMonday),
    });
  }
  return weeks.reverse();
}

const weekLabel = (w: Week) => `${dateShort(fromInputDate(w.from))} → ${dateShort(fromInputDate(w.to))}`;

/* ---------- Tableau en cascade ---------- */
function Statement({ w }: { w: Week }) {
  const line = (label: string, value: number, opts: { sign?: "−"; total?: boolean; hint?: string } = {}) => (
    <div
      className={cx(
        "flex items-baseline justify-between gap-6 px-6 py-3.5",
        opts.total ? "border-y border-gold/25 bg-gold/[0.04]" : "border-b border-line/50",
      )}
    >
      <span className={cx("text-sm", opts.total ? "font-display text-[11px] tracking-[0.24em] text-gold uppercase" : "text-bone")}>
        {label}
        {opts.hint && <span className="ml-2 text-xs text-ash">{opts.hint}</span>}
      </span>
      <span
        className={cx(
          "tabular-nums",
          opts.total ? "font-display text-[15px]" : "text-sm",
          opts.sign === "−" ? "text-crimson" : opts.total ? (value < 0 ? "text-crimson" : "text-bone") : "text-gold-bright",
        )}
      >
        {opts.sign === "−" ? `− ${money(value)}` : money(value)}
      </span>
    </div>
  );
  return (
    <div className="bezel">
      <div className="bezel-core overflow-hidden !p-0">
        {line("Chiffre d'affaires", w.revenue, { hint: `${w.salesCount} vente${w.salesCount > 1 ? "s" : ""}` })}
        {line("Charges", w.charges, { sign: "−" })}
        {line("Salaires", w.salaries, { sign: "−" })}
        {line("Résultat", w.beforePrimes, { total: true })}
        {line("Primes", w.primes, { sign: "−" })}
        {line("Résultat après primes", w.afterPrimes, { total: true })}
        {line(HOLDING.name, w.holding, { sign: "−", hint: `${HOLDING.pct} %` })}
        <div className="metal-gold relative flex items-baseline justify-between gap-6 px-6 py-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]">
          <span className="engraved font-display text-[11px] tracking-[0.28em] uppercase">Résultat net L&apos;Orbit</span>
          <span className="engraved font-display text-[clamp(20px,2.4vw,30px)] leading-none">{money(w.net)}</span>
        </div>
      </div>
    </div>
  );
}

/* ---------- Graphique hebdomadaire ---------- */
function WeeklyChart({ weeks }: { weeks: Week[] }) {
  const data = weeks.slice(0, 12).reverse();
  const W = 760;
  const H = 240;
  const pad = { l: 8, r: 8, t: 16, b: 28 };
  const max = Math.max(1, ...data.map((d) => Math.max(d.revenue, Math.abs(d.net))));
  const slot = (W - pad.l - pad.r) / Math.max(1, data.length);
  const bw = Math.min(18, slot / 3.2);
  const base = H - pad.b;
  const h = (v: number) => (H - pad.t - pad.b) * (Math.abs(v) / max);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Chiffre d'affaires et résultat net par semaine">
      <defs>
        <linearGradient id="bar-ca" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f2dfa6" />
          <stop offset="1" stopColor="#9b7a39" />
        </linearGradient>
        <linearGradient id="bar-net" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ede6d4" />
          <stop offset="1" stopColor="#5f5a51" />
        </linearGradient>
        <linearGradient id="bar-neg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e0485c" />
          <stop offset="1" stopColor="#6e1020" />
        </linearGradient>
      </defs>
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <line key={f} x1={pad.l} x2={W - pad.r} y1={base - (H - pad.t - pad.b) * f} y2={base - (H - pad.t - pad.b) * f} stroke="#2b261e" strokeDasharray="2 4" />
      ))}
      {data.map((d, i) => {
        const cx0 = pad.l + slot * i + slot / 2;
        return (
          <g key={d.key}>
            <title>{`Semaine ${weekLabel(d)} · CA ${money(d.revenue)} · net ${money(d.net)}`}</title>
            <rect x={cx0 - bw - 2} y={base - h(d.revenue)} width={bw} height={h(d.revenue)} rx={3} fill="url(#bar-ca)" />
            <rect x={cx0 + 2} y={base - h(d.net)} width={bw} height={h(d.net)} rx={3} fill={d.net < 0 ? "url(#bar-neg)" : "url(#bar-net)"} />
            <text x={cx0} y={H - 8} textAnchor="middle" fontSize="10" fill={d.current ? "#d9c07f" : "#8e877b"}>
              {dateShort(fromInputDate(d.from))}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/* ---------- Détail d'une semaine ---------- */
type SortKey = "recent" | "ancien" | "montant_desc" | "montant_asc";

function WeekDetail({ w, names, onBack }: { w: Week; names: Record<string, string>; onBack: () => void }) {
  const toast = useToast();
  const [sales, setSales] = useState<Sale[] | null>(null);
  const [employee, setEmployee] = useState("");
  const [source, setSource] = useState<SaleSource | "">("");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<SortKey>("recent");
  const [showVoided, setShowVoided] = useState(false);

  useEffect(() => {
    let alive = true;
    const r = isoRange(w.from, w.to);
    weekSales(r.gte, r.lte).then((res) => {
      if (!alive) return;
      if (!res.ok) return toast(res.error, "err");
      setSales(res.data);
    });
    return () => {
      alive = false;
    };
  }, [w.from, w.to, toast]);

  const sellers = useMemo(() => [...new Set((sales ?? []).map((s) => s.employee_id).filter(Boolean))] as string[], [sales]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    const list = (sales ?? []).filter(
      (x) =>
        (showVoided || !x.voided) &&
        (!employee || x.employee_id === employee) &&
        (!source || x.source === source) &&
        (!s ||
          String(x.number).includes(s) ||
          (x.customer_name ?? "").toLowerCase().includes(s) ||
          (x.sale_items ?? []).some((i) => i.name.toLowerCase().includes(s))),
    );
    const by: Record<SortKey, (a: Sale, b: Sale) => number> = {
      recent: (a, b) => b.created_at.localeCompare(a.created_at),
      ancien: (a, b) => a.created_at.localeCompare(b.created_at),
      montant_desc: (a, b) => Number(b.total) - Number(a.total),
      montant_asc: (a, b) => Number(a.total) - Number(b.total),
    };
    return list.sort(by[sort]);
  }, [sales, employee, source, q, sort, showVoided]);

  const filteredTotal = filtered.filter((s) => !s.voided).reduce((t, s) => t + Number(s.total), 0);

  return (
    <div className="animate-rise">
      <button type="button" onClick={onBack} className="mb-8 inline-flex items-center gap-2 text-sm text-ash transition-colors duration-300 ease-orbit hover:text-gold">
        <ArrowLeft size={14} /> Toutes les semaines
      </button>
      <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-[22px] tracking-[0.18em] text-gilded uppercase">Semaine du {dateFr(fromInputDate(w.from))}</h2>
          <p className="mt-1 text-sm text-ash">au {dateFr(fromInputDate(w.to))}</p>
        </div>
        {w.current && <Badge tone="gold">En cours</Badge>}
      </div>

      <div className="mb-14 grid gap-10 xl:grid-cols-2">
        <Statement w={w} />
        <div className="space-y-10">
          <div>
            <h3 className="rule-title mb-5">Salaires et primes</h3>
            {!w.payroll.length ? (
              <p className="text-sm text-ash">Aucun employé sur cette semaine.</p>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-line/70 bg-coal/50">
                <table className="table-orbit min-w-[520px]">
                  <thead>
                    <tr>
                      <th>Employé</th>
                      <th className="text-right">Chiffre</th>
                      <th className="text-right">Salaire</th>
                      <th className="text-right">Prime</th>
                    </tr>
                  </thead>
                  <tbody>
                    {w.payroll.map((p) => (
                      <tr key={p.id}>
                        <td>
                          <p className="text-bone">{p.name}</p>
                          <p className="text-[11px] text-ash">{num(p.sc)} SC</p>
                        </td>
                        <td className="text-right tabular-nums text-gold-bright">{money(p.revenue)}</td>
                        <td className="text-right tabular-nums text-ash">{money(p.salary)}</td>
                        <td className="text-right tabular-nums text-ash">
                          {money(p.prime)} <span className="text-[11px] text-gold/70">{num(p.primePct)} %</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <div>
            <h3 className="rule-title mb-5">Charges</h3>
            {!w.chargeList.length ? (
              <p className="text-sm text-ash">Aucune charge cette semaine.</p>
            ) : (
              <ul className="divide-y divide-line/50 rounded-2xl border border-line/70 bg-coal/50">
                {w.chargeList.map((c) => (
                  <li key={c.id} className="flex items-baseline justify-between gap-4 px-4 py-3 text-sm">
                    <span>
                      <span className="text-bone">{c.label}</span>
                      <span className="ml-2 text-xs text-ash">
                        {chargeLabel(c.category)} · {dateShort(fromInputDate(c.spent_at))}
                      </span>
                    </span>
                    <span className="tabular-nums text-crimson">− {money(c.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      <h3 className="rule-title mb-6">Ventes de la semaine</h3>
      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_auto] lg:items-end">
        <Field label="Recherche">
          <input className="field !py-2" value={q} onChange={(e) => setQ(e.target.value)} placeholder="N°, client, produit…" />
        </Field>
        <Field label="Employé">
          <select className="field !py-2" value={employee} onChange={(e) => setEmployee(e.target.value)}>
            <option value="">Tous</option>
            {sellers.map((id) => (
              <option key={id} value={id}>{names[id] ?? "—"}</option>
            ))}
          </select>
        </Field>
        <Field label="Origine">
          <select className="field !py-2" value={source} onChange={(e) => setSource(e.target.value as SaleSource | "")}>
            <option value="">Toutes</option>
            {(Object.keys(SOURCES) as SaleSource[]).map((k) => (
              <option key={k} value={k}>{SOURCES[k]}</option>
            ))}
          </select>
        </Field>
        <Field label="Trier par">
          <select className="field !py-2" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
            <option value="recent">Plus récentes</option>
            <option value="ancien">Plus anciennes</option>
            <option value="montant_desc">Montant décroissant</option>
            <option value="montant_asc">Montant croissant</option>
          </select>
        </Field>
        <label className="flex items-center gap-2 pb-2.5 text-sm text-ash">
          <input type="checkbox" className="size-4 accent-[#d9c07f]" checked={showVoided} onChange={(e) => setShowVoided(e.target.checked)} />
          Annulées
        </label>
      </div>

      {sales === null ? (
        <p className="py-10 text-center text-sm text-ash">Chargement des ventes…</p>
      ) : !filtered.length ? (
        <Empty title="Aucune vente">Aucune vente ne correspond aux filtres.</Empty>
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl border border-line/70 bg-coal/50">
            <table className="table-orbit min-w-[860px]">
              <thead>
                <tr>
                  <th>N°</th>
                  <th>Date</th>
                  <th>Employé</th>
                  <th>Origine</th>
                  <th>Articles</th>
                  <th className="text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((s) => {
                  const items = (s.sale_items ?? []).map((i) => `${num(i.qty)}× ${i.name}`).join(", ");
                  return (
                    <tr key={s.id} className={s.voided ? "opacity-45" : ""}>
                      <td className="font-display text-[11px] text-ash">#{s.number}</td>
                      <td className="whitespace-nowrap">
                        <span className="text-bone">{dateShort(s.created_at)}</span>
                        <span className="ml-2 text-gold">{timeFr(s.created_at)}</span>
                      </td>
                      <td>{names[s.employee_id ?? ""] ?? "—"}</td>
                      <td>
                        <Badge tone={s.source === "caisse" ? "ash" : s.source === "reservation" ? "gold" : "silver"}>{SOURCES[s.source]}</Badge>
                      </td>
                      <td className="max-w-[360px] truncate text-ash" title={items}>
                        {items || "—"}
                      </td>
                      <td className={cx("text-right font-display text-[13px]", s.voided ? "text-ash line-through" : "text-gold-bright")}>{money(s.total)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-right text-sm text-ash">
            {filtered.length} vente{filtered.length > 1 ? "s" : ""} · <span className="text-gold-bright">{money(filteredTotal)}</span>
          </p>
        </>
      )}
    </div>
  );
}

/* ---------- Page ---------- */
const SUBTITLE = `Chiffre d'affaires − charges − salaires − primes, puis ${HOLDING.pct} % reversés à ${HOLDING.name}. Une archive par semaine, du lundi au dimanche.`;

type LedgerData = { sales: SaleLite[]; charges: Charge[]; staff: StaffLite[] };

export function ComptaClient({ initial }: { initial?: LedgerData }) {
  const toast = useToast();
  const [data, setData] = useState<LedgerData | null>(initial ?? null);
  const [openKey, setOpenKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await ledgerData();
    if (!res.ok) return toast(res.error, "err");
    setData(res.data);
  }, [toast]);
  useEffect(() => {
    if (!initial) load();
  }, [load, initial]);

  const weeks = useMemo(() => (data ? buildWeeks(data.sales, data.charges, data.staff) : []), [data]);
  const names = useMemo(() => Object.fromEntries((data?.staff ?? []).map((s) => [s.id, s.full_name])), [data]);
  const open = weeks.find((w) => w.key === openKey);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [openKey]);

  if (!data) {
    return (
      <>
        <PageHeader title="Comptabilité" subtitle={SUBTITLE} />
        <p className="py-20 text-center text-sm text-ash">Chargement…</p>
      </>
    );
  }

  if (open) {
    return (
      <>
        <PageHeader title="Comptabilité" subtitle={SUBTITLE} />
        <WeekDetail w={open} names={names} onBack={() => setOpenKey(null)} />
      </>
    );
  }

  const current = weeks[0];

  return (
    <>
      <PageHeader title="Comptabilité" subtitle={SUBTITLE} />

      <section className="mb-14 grid gap-10 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div>
          <h2 className="rule-title mb-6">Semaine en cours · {weekLabel(current)}</h2>
          <Statement w={current} />
        </div>
        <div>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <h2 className="rule-title mb-0 flex-1">12 dernières semaines</h2>
            <div className="flex items-center gap-5 text-xs text-ash">
              <span className="flex items-center gap-2"><span className="size-2.5 rounded-sm bg-gold" /> Chiffre d&apos;affaires</span>
              <span className="flex items-center gap-2"><span className="size-2.5 rounded-sm bg-bone/80" /> Résultat net</span>
            </div>
          </div>
          <div className="bezel">
            <div className="bezel-core p-4 md:p-6">
              <WeeklyChart weeks={weeks} />
            </div>
          </div>
        </div>
      </section>

      <section>
        <h2 className="rule-title mb-6">Grand livre · archives</h2>
        <div className="overflow-x-auto rounded-2xl border border-gold/20 bg-coal/50">
          <table className="table-orbit min-w-[920px]">
            <thead>
              <tr>
                <th>Semaine</th>
                <th className="text-right">Chiffre d&apos;affaires</th>
                <th className="text-right">Charges</th>
                <th className="text-right">Salaires</th>
                <th className="text-right">Primes</th>
                <th className="text-right">{HOLDING.name}</th>
                <th className="text-right">Résultat net</th>
                <th className="w-8" />
              </tr>
            </thead>
            <tbody>
              {weeks.map((w) => (
                <tr key={w.key} className="group cursor-pointer" onClick={() => setOpenKey(w.key)}>
                  <td className="whitespace-nowrap">
                    <span className="text-bone">{weekLabel(w)}</span>
                    <span className="ml-2 text-xs text-ash">{fromInputDate(w.from).getFullYear()}</span>
                    {w.current && (
                      <span className="ml-3">
                        <Badge tone="gold">En cours</Badge>
                      </span>
                    )}
                  </td>
                  <td className="text-right tabular-nums text-gold-bright">{money(w.revenue)}</td>
                  <td className="text-right tabular-nums text-ash">{w.charges ? `− ${money(w.charges)}` : "—"}</td>
                  <td className="text-right tabular-nums text-ash">{w.salaries ? `− ${money(w.salaries)}` : "—"}</td>
                  <td className="text-right tabular-nums text-ash">{w.primes ? `− ${money(w.primes)}` : "—"}</td>
                  <td className="text-right tabular-nums text-ash">{w.holding ? `− ${money(w.holding)}` : "—"}</td>
                  <td className={cx("text-right font-display text-[13px]", w.net < 0 ? "text-crimson" : "text-bone")}>{money(w.net)}</td>
                  <td>
                    <CaretRight size={13} className="text-ash transition-transform duration-500 ease-orbit group-hover:translate-x-0.5 group-hover:text-gold" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
