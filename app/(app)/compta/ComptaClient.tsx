"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, CaretRight, LockSimple } from "@phosphor-icons/react";
import { closePeriod, periodDetail } from "./actions";
import type { Closing } from "@/lib/ledger";
import { SOURCES, chargeLabel } from "@/lib/catalog";
import { dateFr, dateShort, dateTimeFr, fromInputDate, money, num, timeFr } from "@/lib/format";
import { PRIME_LOCK_LABEL, type PayLine } from "@/lib/payroll";
import type { Charge, Sale, SaleSource } from "@/lib/types";
import { Badge, Button, Empty, Field, Modal, PageHeader, cx, useToast } from "@/components/ui";

/** Doit rester identique à HOLDING dans lib/ledger.ts (fichier serveur). */
const HOLDING = { name: "Trivium Capital Group", pct: 50 };

type Period = Omit<Closing, "id" | "closed_by" | "closed_at"> & { key: string; current: boolean };

export type OpenPeriod = Omit<Closing, "id" | "closed_by" | "closed_at" | "period_start" | "period_end"> & { start: string; end: string };

const isOrigin = (iso: string) => new Date(iso).getTime() <= 0;
const periodLabel = (p: Period) =>
  isOrigin(p.period_start) ? `Jusqu'au ${dateShort(p.period_end)}` : `${dateShort(p.period_start)} → ${dateShort(p.period_end)}`;

/* ---------- Tableau en cascade ---------- */
function Statement({ p }: { p: Period }) {
  const line = (label: string, value: number, opts: { sign?: "−"; total?: boolean; hint?: string } = {}) => (
    <div className={cx("flex items-baseline justify-between gap-6 px-6 py-3.5", opts.total ? "border-y border-gold/25 bg-gold/[0.04]" : "border-b border-line/50")}>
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
        {line("Chiffre d'affaires", Number(p.revenue), { hint: `${p.sales_count} vente${p.sales_count > 1 ? "s" : ""}` })}
        {line("Charges", Number(p.charges), { sign: "−" })}
        {line("Salaires", Number(p.salaries), { sign: "−" })}
        {line("Résultat", Number(p.result), { total: true })}
        {line("Primes", Number(p.primes), { sign: "−", hint: Number(p.result) <= 0 ? "bloquées : L'Orbit n'est pas en positif" : undefined })}
        {line("Résultat après primes", Number(p.after_primes), { total: true })}
        {line(HOLDING.name, Number(p.holding), { sign: "−", hint: `${HOLDING.pct} %` })}
        <div className="metal-gold relative flex items-baseline justify-between gap-6 px-6 py-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]">
          <span className="engraved font-display text-[11px] tracking-[0.28em] uppercase">Résultat net L&apos;Orbit</span>
          <span className="engraved font-display text-[clamp(20px,2.4vw,30px)] leading-none">{money(p.net)}</span>
        </div>
      </div>
    </div>
  );
}

/* ---------- Graphique par semaine (une barre par clôture) ---------- */
function WeeklyChart({ periods }: { periods: Period[] }) {
  const data = periods.slice(0, 12).reverse();
  const W = 760;
  const H = 240;
  const pad = { l: 8, r: 8, t: 16, b: 28 };
  const max = Math.max(1, ...data.map((d) => Math.max(Number(d.revenue), Math.abs(Number(d.net)))));
  const slot = (W - pad.l - pad.r) / Math.max(1, data.length);
  const bw = Math.min(18, slot / 3.2);
  const base = H - pad.b;
  const h = (v: number) => (H - pad.t - pad.b) * (Math.abs(Number(v)) / max);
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
            <title>{`${d.current ? "En cours" : periodLabel(d)} · CA ${money(d.revenue)} · net ${money(d.net)}`}</title>
            <rect x={cx0 - bw - 2} y={base - h(d.revenue)} width={bw} height={h(d.revenue)} rx={3} fill="url(#bar-ca)" />
            <rect x={cx0 + 2} y={base - h(d.net)} width={bw} height={h(d.net)} rx={3} fill={Number(d.net) < 0 ? "url(#bar-neg)" : "url(#bar-net)"} />
            <text x={cx0} y={H - 8} textAnchor="middle" fontSize="10" fill={d.current ? "#d9c07f" : "#8e877b"}>
              {d.current ? "En cours" : dateShort(d.period_end)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/* ---------- Détail d'une période ---------- */
type SortKey = "recent" | "ancien" | "montant_desc" | "montant_asc";

function PeriodDetail({ p, onBack }: { p: Period; onBack: () => void }) {
  const toast = useToast();
  const [detail, setDetail] = useState<{ sales: Sale[]; charges: Charge[] } | null>(null);
  const [employee, setEmployee] = useState("");
  const [source, setSource] = useState<SaleSource | "">("");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<SortKey>("recent");
  const [showVoided, setShowVoided] = useState(false);

  useEffect(() => {
    let alive = true;
    periodDetail(p.period_start, p.period_end).then((res) => {
      if (!alive) return;
      if (!res.ok) return toast(res.error, "err");
      setDetail(res.data);
    });
    return () => {
      alive = false;
    };
  }, [p.period_start, p.period_end, toast]);

  const names = useMemo(() => Object.fromEntries(p.payroll.map((l) => [l.id, l.name])), [p.payroll]);
  const sales = detail?.sales ?? null;
  const sellers = useMemo(() => [...new Set((sales ?? []).map((s) => s.employee_id).filter(Boolean))] as string[], [sales]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    const list = (sales ?? []).filter(
      (x) =>
        (showVoided || !x.voided) &&
        (!employee || x.employee_id === employee) &&
        (!source || x.source === source) &&
        (!s || String(x.number).includes(s) || (x.customer_name ?? "").toLowerCase().includes(s) || (x.sale_items ?? []).some((i) => i.name.toLowerCase().includes(s))),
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
        <ArrowLeft size={14} /> Toutes les archives
      </button>
      <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-[22px] tracking-[0.18em] text-gilded uppercase">
            {p.current ? "Semaine en cours" : `Clôture du ${dateFr(p.period_end)}`}
          </h2>
          <p className="mt-1 text-sm text-ash">
            {isOrigin(p.period_start) ? "Depuis l'ouverture" : `Du ${dateTimeFr(p.period_start)}`} {p.current ? "à maintenant" : `au ${dateTimeFr(p.period_end)}`}
          </p>
        </div>
        {p.current ? <Badge tone="gold">En cours</Badge> : <Badge tone="ash">Clôturée</Badge>}
      </div>

      <div className="mb-14 grid gap-10 xl:grid-cols-2">
        <Statement p={p} />
        <div className="space-y-10">
          <div>
            <h3 className="rule-title mb-5">Salaires et primes</h3>
            {!p.payroll.length ? (
              <p className="text-sm text-ash">Aucun employé sur cette période.</p>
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
                    {p.payroll.map((l: PayLine) => (
                      <tr key={l.id}>
                        <td>
                          <p className="text-bone">{l.name}</p>
                          <p className="text-[11px] text-ash">{num(l.sc)} SC</p>
                        </td>
                        <td className="text-right tabular-nums text-gold-bright">{money(l.revenue)}</td>
                        <td className="text-right tabular-nums text-ash">{money(l.salary)}</td>
                        <td className="text-right tabular-nums text-ash">
                          {l.primeLocked ? (
                            <span className="text-xs text-crimson/80" title={PRIME_LOCK_LABEL[l.primeLocked]}>
                              Bloquée · {l.primeLocked === "orbit" ? "Orbit négatif" : "chiffre < salaire"}
                            </span>
                          ) : (
                            <>
                              {money(l.prime)} <span className="text-[11px] text-gold/70">{num(l.bracket.primePct)} %</span>
                            </>
                          )}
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
            {!detail ? (
              <p className="text-sm text-ash">Chargement…</p>
            ) : !detail.charges.length ? (
              <p className="text-sm text-ash">Aucune charge sur cette période.</p>
            ) : (
              <ul className="divide-y divide-line/50 rounded-2xl border border-line/70 bg-coal/50">
                {detail.charges.map((c) => (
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

      <h3 className="rule-title mb-6">Ventes de la période</h3>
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
const SUBTITLE = `Chiffre d'affaires − charges − salaires − primes, puis ${HOLDING.pct} % reversés à ${HOLDING.name}. Clôturez chaque fin de semaine pour archiver et repartir de zéro.`;

export function ComptaClient({ open, closings, error, canClose }: { open?: OpenPeriod; closings: Closing[]; error?: string; canClose: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const periods: Period[] = useMemo(() => {
    const list: Period[] = closings.map((c) => ({ ...c, key: c.id, current: false }));
    if (open) {
      const { start, end, ...rest } = open;
      list.unshift({ ...rest, period_start: start, period_end: end, key: "current", current: true });
    }
    return list;
  }, [open, closings]);

  const selected = periods.find((p) => p.key === openKey);
  const current = periods.find((p) => p.current);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [openKey]);

  async function doClose() {
    setBusy(true);
    const res = await closePeriod();
    setBusy(false);
    if (!res.ok) return toast(res.error, "err");
    setConfirming(false);
    toast(`Semaine clôturée · résultat net ${money(res.data.net)}`);
    router.refresh();
  }

  if (error || !current) {
    return (
      <>
        <PageHeader title="Comptabilité" subtitle={SUBTITLE} />
        <Empty title="Comptabilité indisponible">{error ?? "Impossible de charger la période en cours."}</Empty>
      </>
    );
  }

  if (selected) {
    return (
      <>
        <PageHeader title="Comptabilité" subtitle={SUBTITLE} />
        <PeriodDetail p={selected} onBack={() => setOpenKey(null)} />
      </>
    );
  }

  return (
    <>
      <PageHeader title="Comptabilité" subtitle={SUBTITLE} />

      <section className="mb-14 grid gap-10 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div>
          <h2 className="rule-title mb-6">
            Semaine en cours · {isOrigin(current.period_start) ? "depuis l'ouverture" : `depuis le ${dateShort(current.period_start)}`}
          </h2>
          <Statement p={current} />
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
              <WeeklyChart periods={periods} />
            </div>
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-gold/20 bg-coal/60 px-5 py-4">
            <p className="text-sm text-ash">
              {closings[0] ? `Dernière clôture le ${dateTimeFr(closings[0].period_end)}.` : "Aucune clôture pour l'instant."}
              <br />
              La clôture archive la semaine et remet les compteurs à zéro.
            </p>
            {canClose && (
              <Button onClick={() => setConfirming(true)} icon={<LockSimple size={14} />}>
                Clôturer la semaine
              </Button>
            )}
          </div>
        </div>
      </section>

      <section>
        <h2 className="rule-title mb-6">Grand livre · archives</h2>
        <div className="overflow-x-auto rounded-2xl border border-gold/20 bg-coal/50">
          <table className="table-orbit min-w-[960px]">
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
              {periods.map((p) => (
                <tr key={p.key} className="group cursor-pointer" onClick={() => setOpenKey(p.key)}>
                  <td className="whitespace-nowrap">
                    {p.current ? (
                      <Badge tone="gold">En cours</Badge>
                    ) : (
                      <>
                        <span className="text-bone">{periodLabel(p)}</span>
                        <span className="ml-2 text-xs text-ash">{new Date(p.period_end).getFullYear()}</span>
                      </>
                    )}
                  </td>
                  <td className="text-right tabular-nums text-gold-bright">{money(p.revenue)}</td>
                  <td className="text-right tabular-nums text-ash">{Number(p.charges) ? `− ${money(p.charges)}` : "—"}</td>
                  <td className="text-right tabular-nums text-ash">{Number(p.salaries) ? `− ${money(p.salaries)}` : "—"}</td>
                  <td className="text-right tabular-nums text-ash">{Number(p.primes) ? `− ${money(p.primes)}` : "—"}</td>
                  <td className="text-right tabular-nums text-ash">{Number(p.holding) ? `− ${money(p.holding)}` : "—"}</td>
                  <td className={cx("text-right font-display text-[13px]", Number(p.net) < 0 ? "text-crimson" : "text-bone")}>{money(p.net)}</td>
                  <td>
                    <CaretRight size={13} className="text-ash transition-transform duration-500 ease-orbit group-hover:translate-x-0.5 group-hover:text-gold" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <Modal open={confirming} onClose={() => !busy && setConfirming(false)} title="Clôturer la semaine">
        <div className="space-y-6">
          <p className="text-sm text-ash">
            Le bilan ci-dessous est figé dans les archives. Ensuite, le chiffre, les charges, les salaires et les primes repartent de zéro, dans la Compta comme dans la Caisse. Une clôture ne peut pas être annulée.
          </p>
          <div className="grid grid-cols-2 gap-y-2 rounded-2xl border border-line bg-ink/50 p-4 text-sm">
            <span className="text-ash">Chiffre d&apos;affaires</span>
            <span className="text-right text-bone">{money(current.revenue)}</span>
            <span className="text-ash">Part {HOLDING.name}</span>
            <span className="text-right text-bone">{money(current.holding)}</span>
            <span className="text-ash">Résultat net</span>
            <span className={cx("text-right font-display", Number(current.net) < 0 ? "text-crimson" : "text-gold-bright")}>{money(current.net)}</span>
          </div>
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setConfirming(false)} disabled={busy}>Annuler</Button>
            <Button onClick={doClose} disabled={busy}>{busy ? "Clôture…" : "Clôturer la semaine"}</Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
