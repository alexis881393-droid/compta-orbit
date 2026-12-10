"use client";

import { can } from "@/lib/permissions";
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { CaretDown, DownloadSimple, Prohibit } from "@phosphor-icons/react";
import { listSales, voidSale } from "./actions";
import { SOURCES } from "@/lib/catalog";
import { dateFr, fromInputDate, money, num, timeFr, toInputDate } from "@/lib/format";
import { weekBounds, type WeekRef } from "@/lib/weeks";
import { WeekPicker } from "@/components/WeekPicker";
import type { Me, Sale, SaleSource } from "@/lib/types";
import { Badge, Button, Empty, Field, Modal, PageHeader, Stat, cx, useToast } from "@/components/ui";

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + (m || 0);
};

export function VentesClient({
  me,
  staff,
  partners,
  weeks,
}: {
  me: Me;
  weeks: WeekRef[];
  staff: { id: string; full_name: string; active: boolean }[];
  partners: Record<string, string>;
}) {
  const toast = useToast();
  const isManager = can(me, "ventes_toutes");
  const canVoid = can(me, "ventes_annuler");
  const [week, setWeek] = useState<WeekRef>(weeks[0]);
  const [day, setDay] = useState("");
  const [hFrom, setHFrom] = useState("");
  const [hTo, setHTo] = useState("");
  const [employee, setEmployee] = useState(isManager ? "" : me.id);
  const [source, setSource] = useState<SaleSource | "">("");
  const [showVoided, setShowVoided] = useState(false);
  const [rows, setRows] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<string | null>(null);
  const [voiding, setVoiding] = useState<Sale | null>(null);
  const [reason, setReason] = useState("");

  const names = useMemo(() => Object.fromEntries(staff.map((s) => [s.id, s.full_name])), [staff]);

  const load = useCallback(async () => {
    setLoading(true);
    const b = weekBounds(week);
    const res = await listSales({ gteIso: b.gteIso, lteIso: b.lteIso, employee, source, payment: "" });
    if (res.ok) setRows(res.data);
    else toast(res.error, "err");
    setLoading(false);
  }, [week, employee, source, toast]);
  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    return rows.filter((s) => {
      if (!showVoided && s.voided) return false;
      if (day && toInputDate(new Date(s.created_at)) !== day) return false;
      if (hFrom && hTo) {
        const d = new Date(s.created_at);
        const m = d.getHours() * 60 + d.getMinutes();
        const a = toMin(hFrom);
        const b = toMin(hTo);
        // Plage qui passe minuit (ex. 22:00 → 04:00)
        return a <= b ? m >= a && m <= b : m >= a || m <= b;
      }
      return true;
    });
  }, [rows, showVoided, day, hFrom, hTo]);

  const days = useMemo(() => [...new Set(rows.map((s) => toInputDate(new Date(s.created_at))))].sort(), [rows]);

  const valid = filtered.filter((s) => !s.voided);
  const revenue = valid.reduce((t, s) => t + Number(s.total), 0);
  const discounts = valid.reduce((t, s) => t + Number(s.discount), 0);

  async function confirmVoid() {
    if (!voiding) return;
    const res = await voidSale(voiding.id, reason);
    if (!res.ok) return toast(res.error, "err");
    toast(`Vente n°${voiding.number} annulée`);
    setVoiding(null);
    setReason("");
    load();
  }

  function exportCsv() {
    const head = ["Numéro", "Date", "Heure", "Employé", "Source", "Client", "Articles", "Sous-total", "Remise", "Total", "Annulée"];
    const lines = filtered.map((s) => [
      s.number,
      new Date(s.created_at).toLocaleDateString("fr-FR"),
      timeFr(s.created_at),
      names[s.employee_id ?? ""] ?? "",
      SOURCES[s.source],
      s.customer_name ?? "",
      (s.sale_items ?? []).map((i) => `${num(i.qty)}× ${i.name}`).join(" | "),
      s.subtotal,
      s.discount,
      s.total,
      s.voided ? "oui" : "",
    ]);
    const csv = [head, ...lines].map((l) => l.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(";")).join("\n");
    const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `ventes-orbit-${week.end ? toInputDate(new Date(week.end)) : "semaine-en-cours"}${day ? `-${day}` : ""}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <PageHeader
        title="Ventes"
        subtitle={isManager ? "Toutes les lignes de vente du club. Filtrez par employé, date et heure." : "Vos ventes. Filtrez par date et heure."}
        actions={
          can(me, "ventes_export") ? (
            <Button variant="outline" onClick={exportCsv} disabled={!filtered.length} icon={<DownloadSimple size={14} />}>
              Export CSV
            </Button>
          ) : undefined
        }
      />

      <div className="mb-8 space-y-4">
        <WeekPicker
          weeks={weeks}
          value={week.id}
          onChange={(w) => {
            setWeek(w);
            setDay("");
          }}
        />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-7">
          <Field label="Jour">
            <select className="field !py-2" value={day} onChange={(e) => setDay(e.target.value)}>
              <option value="">Toute la semaine</option>
              {days.map((d) => (
                <option key={d} value={d}>{fromInputDate(d).toLocaleDateString("fr-FR", { weekday: "long", day: "2-digit", month: "2-digit" })}</option>
              ))}
            </select>
          </Field>
          <Field label="Heure de">
            <input type="time" className="field !py-2" value={hFrom} onChange={(e) => setHFrom(e.target.value)} />
          </Field>
          <Field label="Heure à">
            <input type="time" className="field !py-2" value={hTo} onChange={(e) => setHTo(e.target.value)} />
          </Field>
          {isManager && (
            <Field label="Employé">
              <select className="field !py-2" value={employee} onChange={(e) => setEmployee(e.target.value)}>
                <option value="">Tous</option>
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.full_name}
                    {!s.active ? " (inactif)" : ""}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label="Origine">
            <select className="field !py-2" value={source} onChange={(e) => setSource(e.target.value as SaleSource | "")}>
              <option value="">Toutes</option>
              {(Object.keys(SOURCES) as SaleSource[]).map((k) => (
                <option key={k} value={k}>{SOURCES[k]}</option>
              ))}
            </select>
          </Field>
          <label className="flex items-end gap-2 pb-2.5 text-sm text-ash">
            <input type="checkbox" className="size-4 accent-[#d9c07f]" checked={showVoided} onChange={(e) => setShowVoided(e.target.checked)} />
            Afficher les annulées
          </label>
        </div>
        {(hFrom && !hTo) || (!hFrom && hTo) ? <p className="text-xs text-ash">Renseignez les deux heures pour filtrer par horaire.</p> : null}
      </div>

      <div className="mb-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Chiffre d'affaires" value={money(revenue)} accent="gold" />
        <Stat label="Ventes" value={valid.length} />
        <Stat label="Panier moyen" value={money(valid.length ? revenue / valid.length : 0)} />
        <Stat label="Remises" value={money(discounts)} accent="crimson" />
      </div>

      {loading ? (
        <p className="text-sm text-ash">Chargement…</p>
      ) : !filtered.length ? (
        <Empty title="Aucune vente">Aucune vente ne correspond à ces filtres.</Empty>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line/70 bg-coal/50">
          <table className="table-orbit min-w-[900px]">
            <thead>
              <tr>
                <th className="w-8" />
                <th>N°</th>
                <th>Date</th>
                <th>Employé</th>
                <th>Origine</th>
                <th>Client</th>
                <th className="text-right">Total</th>
                {canVoid && <th className="w-10" />}
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => (
                <Fragment key={s.id}>
                  <tr className={cx("cursor-pointer", s.voided && "opacity-45")} onClick={() => setOpen(open === s.id ? null : s.id)}>
                    <td>
                      <CaretDown size={13} className={cx("text-ash transition-transform duration-500 ease-orbit", open === s.id && "rotate-180")} />
                    </td>
                    <td className="font-display text-[11px] text-ash">#{s.number}</td>
                    <td>
                      <span className="text-bone">{dateFr(s.created_at)}</span>
                      <span className="ml-2 text-gold">{timeFr(s.created_at)}</span>
                    </td>
                    <td>{names[s.employee_id ?? ""] ?? "—"}</td>
                    <td>
                      <Badge tone={s.source === "caisse" ? "ash" : s.source === "reservation" ? "gold" : "silver"}>{SOURCES[s.source]}</Badge>
                    </td>
                    <td className="text-ash">
                      {s.customer_name ?? "—"}
                      {s.partner_id && <span className="ml-2 text-xs text-gold/80">via {partners[s.partner_id]}</span>}
                    </td>
                    <td className={cx("text-right font-display text-[13px]", s.voided ? "text-ash line-through" : "text-gold-bright")}>{money(s.total)}</td>
                    {canVoid && (
                      <td onClick={(e) => e.stopPropagation()}>
                        {!s.voided && (
                          <button type="button" title="Annuler la vente" aria-label={`Annuler la vente ${s.number}`} className="rounded-full p-1.5 text-ash transition-colors hover:text-crimson" onClick={() => setVoiding(s)}>
                            <Prohibit size={16} weight="light" />
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                  {open === s.id && (
                    <tr className="!bg-ink/60">
                      <td />
                      <td colSpan={canVoid ? 8 : 7} className="!py-4">
                        <ul className="space-y-1.5">
                          {(s.sale_items ?? []).map((i) => (
                            <li key={i.id} className="flex items-center justify-between gap-4 text-sm">
                              <span>
                                <span className="text-ash">{i.pricing === "minute" ? `${num(i.qty)} min` : `${num(i.qty)}×`}</span>
                                <span className="ml-2 text-bone">{i.name}</span>
                                <span className="ml-2 text-xs text-ash">à {money(i.unit_price)}</span>
                                {Number(i.discount_pct) > 0 && <span className="ml-2 text-xs text-jade">−{num(i.discount_pct)} %</span>}
                              </span>
                              <span className="tabular-nums text-bone">{money(i.line_total)}</span>
                            </li>
                          ))}
                        </ul>
                        {s.note && <p className="mt-3 text-xs italic text-ash">Note : {s.note}</p>}
                        {s.voided && <p className="mt-3 text-xs text-crimson">Annulée{s.void_reason ? ` : ${s.void_reason}` : ""}</p>}
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={!!voiding} onClose={() => setVoiding(null)} title="Annuler la vente">
        {voiding && (
          <div className="space-y-5">
            <p className="text-sm text-bone/85">
              La vente n°{voiding.number} de {money(voiding.total)} sera retirée du chiffre d&apos;affaires et des salaires. Elle reste visible avec le filtre « annulées ».
            </p>
            <Field label="Motif">
              <input className="field" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Erreur de saisie, client parti…" />
            </Field>
            <div className="flex justify-end gap-3">
              <Button variant="ghost" onClick={() => setVoiding(null)}>Garder la vente</Button>
              <Button variant="crimson" onClick={confirmVoid}>Annuler la vente</Button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
