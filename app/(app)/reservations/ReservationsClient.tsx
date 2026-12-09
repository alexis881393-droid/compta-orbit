"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CaretLeft, CaretRight, Plus, Phone, UsersThree, Clock, Warning } from "@phosphor-icons/react";
import { deleteReservation, listReservations, saveReservation, setReservationStatus, settleReservation } from "./actions";
import { categoryLabel, PAYMENTS, RESA_STATUS } from "@/lib/catalog";
import { addDays, dateFr, fromInputDate, money, timeFr, toInputDate } from "@/lib/format";
import type { Me, Payment, Product, Reservation, ResaStatus } from "@/lib/types";
import { Badge, Button, Empty, Field, Modal, PageHeader, Panel, Segmented, cx, useToast } from "@/components/ui";
import { ProductMedia } from "@/components/product/ProductMedia";

type Draft = {
  id?: string;
  product_id: string;
  customer_name: string;
  phone: string;
  date: string;
  time: string;
  duration_min: number;
  guests: number;
  price: number;
  status: ResaStatus;
  note: string;
};

const emptyDraft = (date: string, p?: Product): Draft => ({
  product_id: p?.id ?? "",
  customer_name: "",
  phone: "",
  date,
  time: "22:00",
  duration_min: p?.pricing === "minute" ? Math.max(15, p.min_qty) : 120,
  guests: 2,
  price: p ? priceFor(p, p.pricing === "minute" ? Math.max(15, p.min_qty) : 120) : 0,
  status: "confirmee",
  note: "",
});

function priceFor(p: Product | undefined, minutes: number) {
  if (!p) return 0;
  if (p.pricing === "minute") return Number(p.price) * Math.max(minutes, p.min_qty);
  if (p.pricing === "devis") return 0;
  return Number(p.price);
}

const overlaps = (a: { s: number; e: number }, b: { s: number; e: number }) => a.s < b.e && b.s < a.e;

export function ReservationsClient({ me, spaces, staff }: { me: Me; spaces: Product[]; staff: Record<string, string> }) {
  const toast = useToast();
  const [date, setDate] = useState(toInputDate(new Date()));
  const [span, setSpan] = useState<"jour" | "semaine">("jour");
  const [rows, setRows] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [payFor, setPayFor] = useState<Reservation | null>(null);
  const [payMethod, setPayMethod] = useState<Payment>("especes");

  const load = useCallback(async () => {
    setLoading(true);
    const from = fromInputDate(date);
    const to = addDays(from, span === "jour" ? 1 : 7);
    // On charge aussi la veille pour détecter les chevauchements après minuit.
    const r = await listReservations(addDays(from, -1).toISOString(), to.toISOString());
    if (!r.ok) toast(r.error, "err");
    setRows(r.ok ? r.data : []);
    setLoading(false);
  }, [date, span, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const fromTs = fromInputDate(date).getTime();
  const visible = rows.filter((r) => new Date(r.starts_at).getTime() >= fromTs);
  const byDay = useMemo(() => {
    const m = new Map<string, Reservation[]>();
    for (const r of visible) {
      const k = toInputDate(new Date(r.starts_at));
      m.set(k, [...(m.get(k) ?? []), r]);
    }
    return [...m.entries()];
  }, [visible]);

  const active = visible.filter((r) => r.status !== "annulee");
  const expected = active.reduce((s, r) => s + Number(r.price), 0);
  const cashed = active.filter((r) => r.sale_id).reduce((s, r) => s + Number(r.price), 0);

  const space = spaces.find((s) => s.id === draft?.product_id);
  const conflict = useMemo(() => {
    if (!draft?.product_id || !draft.date || !draft.time) return null;
    const s = new Date(`${draft.date}T${draft.time}`).getTime();
    const range = { s, e: s + draft.duration_min * 60000 };
    return rows.find(
      (r) =>
        r.id !== draft.id &&
        r.product_id === draft.product_id &&
        r.status !== "annulee" &&
        overlaps(range, { s: new Date(r.starts_at).getTime(), e: new Date(r.starts_at).getTime() + r.duration_min * 60000 }),
    );
  }, [draft, rows]);

  function edit(r: Reservation) {
    const d = new Date(r.starts_at);
    setDraft({
      id: r.id,
      product_id: r.product_id ?? "",
      customer_name: r.customer_name,
      phone: r.phone ?? "",
      date: toInputDate(d),
      time: d.toTimeString().slice(0, 5),
      duration_min: r.duration_min,
      guests: r.guests,
      price: Number(r.price),
      status: r.status,
      note: r.note ?? "",
    });
  }

  function patchDraft(p: Partial<Draft>) {
    setDraft((d) => {
      if (!d) return d;
      const next = { ...d, ...p };
      const sp = spaces.find((s) => s.id === next.product_id);
      if (sp && sp.pricing !== "devis" && ("product_id" in p || "duration_min" in p)) {
        if ("product_id" in p && sp.pricing === "minute") next.duration_min = Math.max(next.duration_min, sp.min_qty);
        next.price = priceFor(sp, next.duration_min);
      }
      return next;
    });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft || !space) return;
    if (space.pricing === "minute" && draft.duration_min < space.min_qty) return toast(`${space.name} : ${space.min_qty} minutes minimum.`, "err");
    setSaving(true);
    const payload = {
      product_id: draft.product_id,
      space: space.name,
      customer_name: draft.customer_name.trim(),
      phone: draft.phone.trim() || null,
      starts_at: new Date(`${draft.date}T${draft.time}`).toISOString(),
      duration_min: draft.duration_min,
      guests: draft.guests,
      price: draft.price,
      status: draft.status,
      note: draft.note.trim() || null,
    };
    const r = await saveReservation(draft.id, payload);
    setSaving(false);
    if (!r.ok) return toast(r.error, "err");
    toast(draft.id ? "Réservation modifiée" : "Réservation créée");
    setDraft(null);
    load();
  }

  async function setStatus(r: Reservation, status: ResaStatus) {
    const res = await setReservationStatus(r.id, status);
    if (!res.ok) return toast(res.error, "err");
    load();
  }

  async function settle() {
    if (!payFor) return;
    const r = await settleReservation(payFor.id, payMethod);
    if (!r.ok) return toast(r.error, "err");
    toast(`Réservation encaissée · ${money(payFor.price)}`);
    setPayFor(null);
    load();
  }

  async function remove(r: Reservation) {
    if (!confirm(`Supprimer la réservation de ${r.customer_name} ?`)) return;
    const res = await deleteReservation(r.id);
    if (!res.ok) return toast(res.error, "err");
    load();
  }

  const grouped = ["vip", "salle", "privatisation"] as const;

  return (
    <>
      <PageHeader
        title="Réservations"
        subtitle="Carrés, balcons, salles à thème et privatisations. L'encaissement crée la vente à votre nom."
        actions={
          <Button onClick={() => setDraft(emptyDraft(date))} icon={<Plus size={14} />}>
            Nouvelle réservation
          </Button>
        }
      />

      {/* Espaces réservables : un clic ouvre une réservation pré-remplie */}
      <section className="mb-14 space-y-10">
        {grouped.map((g) => {
          const list = spaces.filter((s) => s.category === g);
          if (!list.length) return null;
          return (
            <div key={g}>
              <h2 className="rule-title mb-6">{categoryLabel(g)}</h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-4">
                {list.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setDraft(emptyDraft(date, s))}
                    className="group flex flex-col items-center rounded-[1.4rem] border border-line/70 bg-coal/60 px-3 pb-5 pt-5 text-center transition-all duration-500 ease-orbit hover:border-gold/30 hover:bg-onyx active:scale-[0.98]"
                  >
                    <ProductMedia product={s} size={84} className="transition-transform duration-700 ease-orbit group-hover:scale-[1.04]" />
                    <p className="mt-4 font-display text-[11px] leading-snug tracking-[0.12em] text-gold-bright uppercase">{s.name}</p>
                    <p className="mt-1.5 font-display text-[15px] tracking-wide text-crimson">
                      {s.pricing === "devis" ? "Sur devis" : `${money(s.price)}${s.pricing === "minute" ? " / min" : ""}`}
                    </p>
                    {s.description && <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-ash">{s.description}</p>}
                    <span className="mt-3 text-[11px] text-gold/70 transition-colors group-hover:text-gold">Réserver</span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </section>

      <h2 className="rule-title mb-6">Planning</h2>
      <div className="mb-8 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1 rounded-full border border-line bg-coal/60 p-1">
          <button type="button" className="rounded-full p-2 text-ash hover:text-bone" onClick={() => setDate(toInputDate(addDays(fromInputDate(date), span === "jour" ? -1 : -7)))} aria-label="Précédent">
            <CaretLeft size={14} />
          </button>
          <input type="date" className="bg-transparent px-2 text-sm text-bone outline-none" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
          <button type="button" className="rounded-full p-2 text-ash hover:text-bone" onClick={() => setDate(toInputDate(addDays(fromInputDate(date), span === "jour" ? 1 : 7)))} aria-label="Suivant">
            <CaretRight size={14} />
          </button>
        </div>
        <Button variant="ghost" size="sm" onClick={() => setDate(toInputDate(new Date()))}>
          Aujourd&apos;hui
        </Button>
        <Segmented value={span} onChange={setSpan} options={[{ value: "jour", label: "Jour" }, { value: "semaine", label: "7 jours" }]} />
        <div className="flex items-center gap-5 text-sm md:ml-auto">
          <span className="text-ash">
            {active.length} réservation{active.length > 1 ? "s" : ""}
          </span>
          <span className="text-ash">
            Prévu <span className="ml-1 text-bone">{money(expected)}</span>
          </span>
          <span className="text-ash">
            Encaissé <span className="ml-1 font-display text-gilded">{money(cashed)}</span>
          </span>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-ash">Chargement…</p>
      ) : !byDay.length ? (
        <Empty title="Aucune réservation">Aucune réservation sur cette période. Créez-en une avec « Nouvelle réservation ».</Empty>
      ) : (
        <div className="space-y-12">
          {byDay.map(([day, list]) => (
            <section key={day}>
              <h2 className="rule-title mb-6">{dateFr(fromInputDate(day))}</h2>
              <div className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
                {list.map((r) => {
                  const st = RESA_STATUS[r.status];
                  const end = new Date(new Date(r.starts_at).getTime() + r.duration_min * 60000);
                  return (
                    <Panel key={r.id} coreClassName={cx(r.status === "annulee" && "opacity-55")}>
                      <div className="flex items-start gap-4">
                        <div className="text-center">
                          <p className="font-display text-lg tracking-wider text-gold-bright">{timeFr(r.starts_at)}</p>
                          <p className="text-[11px] text-ash">→ {timeFr(end)}</p>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-display text-[12px] tracking-[0.16em] text-bone uppercase">{r.space}</p>
                            <Badge tone={st.tone}>{st.label}</Badge>
                            {r.sale_id && <Badge tone="jade">Encaissée</Badge>}
                          </div>
                          <p className="mt-2 text-sm text-bone">{r.customer_name}</p>
                          <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ash">
                            <span className="inline-flex items-center gap-1.5">
                              <UsersThree size={13} weight="light" /> {r.guests}
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              <Clock size={13} weight="light" /> {r.duration_min} min
                            </span>
                            {r.phone && (
                              <span className="inline-flex items-center gap-1.5">
                                <Phone size={13} weight="light" /> {r.phone}
                              </span>
                            )}
                            <span>Par {staff[r.employee_id ?? ""] ?? "—"}</span>
                          </div>
                          {r.note && <p className="mt-2 text-xs italic text-ash">{r.note}</p>}
                        </div>
                        <p className="shrink-0 font-display text-[15px] text-crimson">{Number(r.price) > 0 ? money(r.price) : "Devis"}</p>
                      </div>
                      <div className="mt-4 flex flex-wrap gap-2 border-t border-line/60 pt-3">
                        {r.status === "en_attente" && (
                          <Button size="sm" variant="outline" onClick={() => setStatus(r, "confirmee")}>Confirmer</Button>
                        )}
                        {(r.status === "confirmee" || r.status === "en_attente") && (
                          <Button size="sm" variant="outline" onClick={() => setStatus(r, "arrivee")}>Client arrivé</Button>
                        )}
                        {r.status === "arrivee" && (
                          <Button size="sm" variant="outline" onClick={() => setStatus(r, "terminee")}>Terminer</Button>
                        )}
                        {!r.sale_id && r.status !== "annulee" && (
                          <Button size="sm" onClick={() => { setPayMethod("especes"); setPayFor(r); }}>Encaisser</Button>
                        )}
                        <Button size="sm" variant="ghost" onClick={() => edit(r)}>Modifier</Button>
                        {r.status !== "annulee" && !r.sale_id && (
                          <Button size="sm" variant="ghost" onClick={() => setStatus(r, "annulee")}>Annuler</Button>
                        )}
                        {me.level >= 2 && !r.sale_id && (
                          <Button size="sm" variant="ghost" className="hover:!text-crimson" onClick={() => remove(r)}>Supprimer</Button>
                        )}
                      </div>
                    </Panel>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Formulaire */}
      <Modal open={!!draft} onClose={() => setDraft(null)} title={draft?.id ? "Modifier la réservation" : "Nouvelle réservation"} wide>
        {draft && (
          <form onSubmit={save} className="space-y-6">
            <div>
              <span className="label">Espace</span>
              <div className="space-y-4">
                {grouped.map((g) => {
                  const list = spaces.filter((s) => s.category === g);
                  if (!list.length) return null;
                  return (
                    <div key={g}>
                      <p className="mb-2 text-[11px] text-gold/70">{categoryLabel(g)}</p>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        {list.map((s) => (
                          <button
                            type="button"
                            key={s.id}
                            onClick={() => patchDraft({ product_id: s.id })}
                            className={cx(
                              "flex items-center gap-3 rounded-2xl border p-2.5 text-left transition-all duration-500 ease-orbit",
                              draft.product_id === s.id ? "border-gold bg-gold/10" : "border-line hover:border-gold/40",
                            )}
                          >
                            <ProductMedia product={s} size={40} />
                            <span className="min-w-0">
                              <span className="block truncate text-sm text-bone">{s.name}</span>
                              <span className="block text-xs text-crimson">
                                {s.pricing === "devis" ? "Sur devis" : `${money(s.price)}${s.pricing === "minute" ? " / min" : ""}`}
                              </span>
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Client">
                <input className="field" required value={draft.customer_name} onChange={(e) => patchDraft({ customer_name: e.target.value })} />
              </Field>
              <Field label="Téléphone">
                <input className="field" value={draft.phone} onChange={(e) => patchDraft({ phone: e.target.value })} />
              </Field>
              <Field label="Date">
                <input type="date" className="field" required value={draft.date} onChange={(e) => patchDraft({ date: e.target.value })} />
              </Field>
              <Field label="Heure">
                <input type="time" className="field" required value={draft.time} onChange={(e) => patchDraft({ time: e.target.value })} />
              </Field>
              <Field label="Durée (minutes)" hint={space?.pricing === "minute" ? `${space.min_qty} minutes minimum` : undefined}>
                <input
                  type="number"
                  min={space?.pricing === "minute" ? space.min_qty : 15}
                  step={5}
                  className="field"
                  required
                  value={draft.duration_min}
                  onChange={(e) => patchDraft({ duration_min: Number(e.target.value) || 0 })}
                />
              </Field>
              <Field label="Personnes">
                <input type="number" min={1} className="field" required value={draft.guests} onChange={(e) => patchDraft({ guests: Number(e.target.value) || 1 })} />
              </Field>
              <Field label="Prix (N$)" hint={space?.pricing === "devis" ? "Montant du devis convenu avec le client" : "Calculé depuis la carte, modifiable"}>
                <input type="number" min={0} className="field" required value={draft.price} onChange={(e) => patchDraft({ price: Number(e.target.value) || 0 })} />
              </Field>
              <Field label="Statut">
                <select className="field" value={draft.status} onChange={(e) => patchDraft({ status: e.target.value as ResaStatus })}>
                  {(Object.keys(RESA_STATUS) as ResaStatus[]).map((k) => (
                    <option key={k} value={k}>{RESA_STATUS[k].label}</option>
                  ))}
                </select>
              </Field>
              <Field label="Note" className="sm:col-span-2">
                <input className="field" value={draft.note} onChange={(e) => patchDraft({ note: e.target.value })} placeholder="Décor de la salle, bouteille choisie, anniversaire…" />
              </Field>
            </div>

            {conflict && (
              <p className="flex items-start gap-2 rounded-xl border border-crimson/40 bg-crimson/10 px-4 py-3 text-sm">
                <Warning size={18} className="mt-0.5 shrink-0 text-crimson" />
                {conflict.space} est déjà réservé à {timeFr(conflict.starts_at)} pour {conflict.customer_name}.
              </p>
            )}

            <div className="flex justify-end gap-3">
              <Button type="button" variant="ghost" onClick={() => setDraft(null)}>Fermer</Button>
              <Button type="submit" disabled={saving || !draft.product_id}>
                {saving ? "Enregistrement…" : draft.id ? "Enregistrer" : "Créer la réservation"}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Encaissement */}
      <Modal open={!!payFor} onClose={() => setPayFor(null)} title="Encaisser la réservation">
        {payFor && (
          <div className="space-y-6">
            <div className="flex items-end justify-between border-b border-line pb-5">
              <div>
                <p className="text-sm text-bone">{payFor.space}</p>
                <p className="text-xs text-ash">{payFor.customer_name}</p>
              </div>
              <p className="font-display text-2xl text-gilded">{money(payFor.price)}</p>
            </div>
            <Segmented<Payment>
              value={payMethod}
              onChange={setPayMethod}
              options={(Object.keys(PAYMENTS) as Payment[]).map((k) => ({ value: k, label: PAYMENTS[k] }))}
              className="w-full [&>button]:flex-1"
            />
            {Number(payFor.price) <= 0 && <p className="text-sm text-crimson">Indiquez d&apos;abord le prix du devis (Modifier).</p>}
            <div className="flex justify-end gap-3">
              <Button variant="ghost" onClick={() => setPayFor(null)}>Fermer</Button>
              <Button onClick={settle} disabled={Number(payFor.price) <= 0}>Encaisser {money(payFor.price)}</Button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
