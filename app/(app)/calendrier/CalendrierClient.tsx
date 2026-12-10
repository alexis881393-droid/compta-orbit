"use client";

import { can } from "@/lib/permissions";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CaretLeft, CaretRight, Plus, UsersThree, Clock, PencilSimple, Trash, CheckCircle, Question, XCircle } from "@phosphor-icons/react";
import { addDays, fromInputDate, money, timeFr, toInputDate } from "@/lib/format";
import { RESA_STATUS } from "@/lib/catalog";
import type { EventKind, Me, ResaStatus } from "@/lib/types";
import { EVENT_KIND, normalizeKind } from "@/lib/tablette-rules";
import { Badge, Button, Field, Modal, PageHeader, Segmented, cx, useToast, useConfirm } from "@/components/ui";
import { FlyerPicker } from "@/components/FlyerPicker";
import { calendarData, deleteEvent, saveEvent, setPresence, type CalEvent, type CalResa, type Presence } from "./actions";

const WEEKDAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const CAT_COLOR: Record<string, string> = {
  vip: "bg-gold",
  salle: "bg-crimson",
  privatisation: "bg-[#c9cad0]",
};
const PRESENCE: { key: Presence; label: string; icon: React.ElementType; tone: string }[] = [
  { key: "present", label: "Présent", icon: CheckCircle, tone: "border-jade text-jade bg-jade/10" },
  { key: "peut_etre", label: "Peut-être", icon: Question, tone: "border-gold text-gold bg-gold/10" },
  { key: "absent", label: "Absent", icon: XCircle, tone: "border-crimson text-[#ff7d8e] bg-crimson/10" },
];

type Draft = {
  id?: string;
  title: string;
  description: string;
  event_date: string;
  start_time: string;
  kind: EventKind;
  image: Blob | null;
  existingUrl: string | null;
  removeImage: boolean;
};

const monthLabel = (d: Date) => d.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
const dayLabel = (ymd: string) => fromInputDate(ymd).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });

export function CalendrierClient({ me, staff }: { me: Me; staff: Record<string, string> }) {
  const toast = useToast();
  const ask = useConfirm();
  const canEdit = can(me, "calendrier_gerer");
  const seeResas = can(me, "calendrier_reservations");
  const seeAll = can(me, "calendrier_presences");
  const today = toInputDate(new Date());
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [events, setEvents] = useState<CalEvent[]>([]);
  const [resas, setResas] = useState<CalResa[]>([]);
  const [loading, setLoading] = useState(true);
  const [day, setDay] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);

  // Grille : du lundi précédant le 1er au dimanche suivant le dernier jour du mois
  const cells = useMemo(() => {
    const first = month;
    const start = addDays(first, -((first.getDay() + 6) % 7));
    const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
    const end = addDays(last, 6 - ((last.getDay() + 6) % 7));
    const out: Date[] = [];
    for (let d = start; d <= end; d = addDays(d, 1)) out.push(d);
    return out;
  }, [month]);

  const load = useCallback(async () => {
    setLoading(true);
    const start = cells[0];
    const end = addDays(cells[cells.length - 1], 1);
    const r = await calendarData({ gteIso: start.toISOString(), ltIso: end.toISOString(), from: toInputDate(start), to: toInputDate(cells[cells.length - 1]) });
    setLoading(false);
    if (!r.ok) return toast(r.error, "err");
    setEvents(r.data.events);
    setResas(r.data.reservations);
  }, [cells, toast]);
  useEffect(() => {
    load();
  }, [load]);

  const eventsByDay = useMemo(() => {
    const m = new Map<string, CalEvent[]>();
    events.forEach((e) => m.set(e.event_date, [...(m.get(e.event_date) ?? []), e]));
    return m;
  }, [events]);
  const resasByDay = useMemo(() => {
    const m = new Map<string, CalResa[]>();
    resas.forEach((r) => {
      const k = toInputDate(new Date(r.starts_at));
      m.set(k, [...(m.get(k) ?? []), r]);
    });
    return m;
  }, [resas]);

  const inMonth = (d: Date) => d.getMonth() === month.getMonth();
  const monthEvents = events.filter((e) => fromInputDate(e.event_date).getMonth() === month.getMonth());
  const monthResas = resas.filter((r) => new Date(r.starts_at).getMonth() === month.getMonth());
  const upcoming = events.filter((e) => e.event_date >= today).sort((a, b) => a.event_date.localeCompare(b.event_date));

  function newDraft(date: string): Draft {
    return { title: "", description: "", event_date: date, start_time: "23:00", kind: "club", image: null, existingUrl: null, removeImage: false };
  }

  function openDay(ymd: string) {
    setDay(ymd);
    const empty = !(eventsByDay.get(ymd)?.length || resasByDay.get(ymd)?.length);
    setDraft(canEdit && empty ? newDraft(ymd) : null);
  }

  function closeModal() {
    setDay(null);
    setDraft(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setSaving(true);
    const fd = new FormData();
    if (draft.id) fd.set("id", draft.id);
    fd.set("title", draft.title);
    fd.set("description", draft.description);
    fd.set("event_date", draft.event_date);
    fd.set("start_time", draft.start_time);
    fd.set("kind", draft.kind);
    if (draft.image) fd.set("image", new File([draft.image], "flyer.jpg", { type: "image/jpeg" }));
    else if (draft.removeImage) fd.set("remove_image", "1");
    const r = await saveEvent(fd);
    setSaving(false);
    if (!r.ok) return toast(r.error, "err");
    toast(draft.id ? "Soirée mise à jour" : "Soirée publiée");
    setDay(draft.event_date);
    setDraft(null);
    load();
  }

  async function remove(ev: CalEvent) {
    if (!(await ask(`Supprimer la soirée « ${ev.title} » et son flyer ?`, { title: "Supprimer la soirée", confirmLabel: "Supprimer", danger: true }))) return;
    const r = await deleteEvent(ev.id);
    if (!r.ok) return toast(r.error, "err");
    toast("Soirée supprimée");
    load();
  }

  async function presence(ev: CalEvent, status: Presence) {
    const mine = ev.attendance.find((a) => a.employee_id === me.id)?.status;
    const next = mine === status ? null : status;
    // Mise à jour immédiate à l'écran
    setEvents((list) =>
      list.map((x) =>
        x.id !== ev.id
          ? x
          : {
              ...x,
              attendance: [...x.attendance.filter((a) => a.employee_id !== me.id), ...(next ? [{ employee_id: me.id, status: next }] : [])],
            },
      ),
    );
    const r = await setPresence(ev.id, next);
    if (!r.ok) {
      toast(r.error, "err");
      load();
    }
  }

  const dayEvents = day ? (eventsByDay.get(day) ?? []) : [];
  const dayResas = day ? (resasByDay.get(day) ?? []) : [];

  return (
    <>
      <PageHeader
        title="Calendrier"
        subtitle="Soirées et réservations du club. Touchez un jour pour voir le détail, signaler votre présence ou créer une soirée."
        actions={
          canEdit && (
            <Button onClick={() => { setDay(today); setDraft(newDraft(today)); }} icon={<Plus size={14} />}>
              Nouvelle soirée
            </Button>
          )
        }
      />

      {/* Barre du mois */}
      <div className="mb-8 flex flex-wrap items-end justify-between gap-6">
        <div className="flex items-center gap-4">
          <button type="button" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} className="grid size-11 place-items-center rounded-full border border-line text-ash transition-colors hover:border-gold/50 hover:text-gold" aria-label="Mois précédent">
            <CaretLeft size={16} />
          </button>
          <h2 className="min-w-[11ch] text-center font-display text-[22px] tracking-[0.2em] text-gilded uppercase md:text-[30px]">{monthLabel(month)}</h2>
          <button type="button" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} className="grid size-11 place-items-center rounded-full border border-line text-ash transition-colors hover:border-gold/50 hover:text-gold" aria-label="Mois suivant">
            <CaretRight size={16} />
          </button>
          <Button variant="ghost" size="sm" onClick={() => { const d = new Date(); setMonth(new Date(d.getFullYear(), d.getMonth(), 1)); }}>
            Aujourd&apos;hui
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-6 text-sm">
          <span className="text-ash">
            <span className="mr-1.5 font-display text-gold-bright">{monthEvents.length}</span> soirée{monthEvents.length > 1 ? "s" : ""}
          </span>
          {seeResas && (
          <span className="text-ash">
            <span className="mr-1.5 font-display text-bone">{monthResas.length}</span> réservation{monthResas.length > 1 ? "s" : ""}
          </span>
          )}
          {seeResas && (
          <span className="flex items-center gap-4 text-xs text-ash">
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-gold" /> VIP</span>
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-crimson" /> Salles</span>
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-[#c9cad0]" /> Privatisation</span>
          </span>
          )}
        </div>
      </div>

      {/* Grille */}
      <div className={cx("frame bg-coal/40 p-2 transition-opacity duration-500 md:p-3", loading && "opacity-60")}>
        <div className="grid grid-cols-7 gap-1.5 md:gap-2">
          {WEEKDAYS.map((w) => (
            <div key={w} className="pb-2 pt-1 text-center text-[10px] tracking-[0.3em] text-gold/70 uppercase">
              {w}
            </div>
          ))}
          {cells.map((d) => {
            const ymd = toInputDate(d);
            const evs = eventsByDay.get(ymd) ?? [];
            const rs = resasByDay.get(ymd) ?? [];
            const hero = evs.find((e) => e.image_url) ?? evs[0];
            const isToday = ymd === today;
            const present = evs.reduce((n, e) => n + e.attendance.filter((a) => a.status === "present").length, 0);
            return (
              <button
                key={ymd}
                type="button"
                onClick={() => openDay(ymd)}
                className={cx(
                  "group relative flex min-h-[78px] flex-col overflow-hidden rounded-xl border p-1.5 text-left transition-all duration-500 ease-orbit md:min-h-[148px] md:rounded-2xl md:p-2.5",
                  inMonth(d) ? "bg-onyx/70" : "bg-ink/40 opacity-45",
                  isToday ? "border-gold shadow-[0_0_0_1px_rgba(217,192,127,0.35)]" : evs.length ? "border-gold/30" : "border-line/60 hover:border-gold/30",
                )}
              >
                {hero?.image_url && (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={hero.image_url} alt="" loading="lazy" className="absolute inset-0 size-full object-cover opacity-75 transition-transform duration-[1200ms] ease-orbit group-hover:scale-110" />
                    <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/55 to-ink/10" />
                  </>
                )}
                <div className="relative flex items-start justify-between">
                  <span className={cx("font-display text-[12px] md:text-[15px]", isToday ? "text-gold-bright" : "text-bone/90")}>{d.getDate()}</span>
                  {seeAll && present > 0 && (
                    <span className="hidden items-center gap-1 rounded-full bg-ink/70 px-1.5 py-0.5 text-[10px] text-jade md:inline-flex">
                      <UsersThree size={11} /> {present}
                    </span>
                  )}
                </div>

                <div className="relative mt-auto space-y-1">
                  {evs.slice(0, 2).map((e) => (
                    <p key={e.id} className="truncate font-display text-[8px] tracking-[0.12em] text-gold-bright uppercase md:text-[10px]">
                      {e.title}
                    </p>
                  ))}
                  {/* Réservations : pastilles sur mobile, lignes sur grand écran */}
                  {rs.length > 0 && (
                    <>
                      <div className="flex gap-0.5 md:hidden">
                        {rs.slice(0, 4).map((r) => (
                          <span key={r.id} className={cx("size-1.5 rounded-full", CAT_COLOR[r.category ?? ""] ?? "bg-ash")} />
                        ))}
                      </div>
                      <div className="hidden space-y-0.5 md:block">
                        {rs.slice(0, evs.length ? 2 : 3).map((r) => (
                          <p key={r.id} className="flex items-center gap-1.5 truncate rounded-md bg-ink/60 px-1.5 py-0.5 text-[10px] text-bone/85">
                            <span className={cx("h-2.5 w-0.5 shrink-0 rounded-full", CAT_COLOR[r.category ?? ""] ?? "bg-ash")} />
                            <span className="text-ash">{timeFr(r.starts_at)}</span>
                            <span className="truncate">{r.space}</span>
                          </p>
                        ))}
                        {rs.length > (evs.length ? 2 : 3) && <p className="px-1.5 text-[10px] text-ash">+{rs.length - (evs.length ? 2 : 3)} autres</p>}
                      </div>
                    </>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Prochaines soirées */}
      {upcoming.length > 0 && (
        <section className="mt-14">
          <h2 className="rule-title mb-6">Prochaines soirées</h2>
          <div className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-4 md:mx-0 md:px-0">
            {upcoming.map((e) => {
              const mine = e.attendance.find((a) => a.employee_id === me.id)?.status;
              return (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => openDay(e.event_date)}
                  className="group relative aspect-[4/5] w-56 shrink-0 snap-start overflow-hidden rounded-[1.4rem] border border-gold/30 bg-onyx text-left"
                >
                  {e.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={e.image_url} alt="" loading="lazy" className="absolute inset-0 size-full object-cover transition-transform duration-[1200ms] ease-orbit group-hover:scale-105" />
                  ) : (
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_30%,rgba(212,42,64,0.35),transparent_60%)]" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/40 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-4">
                    <p className="text-[11px] capitalize text-gold">{dayLabel(e.event_date)}{e.start_time ? ` · ${e.start_time}` : ""}</p>
                    <p className="mt-1 font-display text-[13px] leading-snug tracking-[0.12em] text-bone uppercase">{e.title}</p>
                    <div className="mt-2 flex items-center gap-2 text-[11px] text-ash">
                      {seeAll && (
                        <>
                          <UsersThree size={12} /> {e.attendance.filter((a) => a.status === "present").length} présents
                        </>
                      )}
                      {mine && <Badge tone={mine === "present" ? "jade" : mine === "absent" ? "crimson" : "gold"}>{PRESENCE.find((p) => p.key === mine)?.label}</Badge>}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Détail du jour / formulaire */}
      <Modal open={!!day} onClose={closeModal} title={draft ? (draft.id ? "Modifier la soirée" : "Nouvelle soirée") : day ? dayLabel(day) : ""} wide>
        {draft ? (
          <form onSubmit={submit} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-[1fr_160px_120px]">
              <Field label="Titre">
                <input className="field" required value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="Red Night, Gala Black…" />
              </Field>
              <Field label="Date">
                <input type="date" className="field" required value={draft.event_date} onChange={(e) => setDraft({ ...draft, event_date: e.target.value })} />
              </Field>
              <Field label="Heure">
                <input type="time" className="field" value={draft.start_time} onChange={(e) => setDraft({ ...draft, start_time: e.target.value })} />
              </Field>
            </div>
            <div>
              <span className="label">Type</span>
              <Segmented<EventKind>
                value={draft.kind}
                onChange={(kind) => setDraft({ ...draft, kind })}
                options={[
                  { value: "club", label: EVENT_KIND.club },
                  { value: "rooftop", label: EVENT_KIND.rooftop },
                  { value: "autre", label: EVENT_KIND.autre },
                ]}
              />
              <p className="mt-2 text-xs text-ash">Tablette publique : espaces VIP uniquement les soirs de soirée boîte de nuit. Une soirée rooftop bloque la privatisation du rooftop.</p>
            </div>
            <Field label="Description" hint="Visible par le public sur la tablette">
              <textarea className="field min-h-24" value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} placeholder="Line-up, dress code, ambiance…" />
            </Field>
            <div>
              <span className="label">Flyer</span>
              <FlyerPicker
                value={draft.image}
                onChange={(image) => setDraft({ ...draft, image })}
                existingUrl={draft.removeImage ? null : draft.existingUrl}
                onRemoveExisting={() => setDraft({ ...draft, removeImage: true })}
              />
            </div>
            <div className="flex justify-end gap-3 border-t border-line pt-5">
              <Button type="button" variant="ghost" onClick={() => (dayEvents.length || dayResas.length || draft.id ? setDraft(null) : closeModal())}>
                {dayEvents.length || dayResas.length || draft.id ? "Retour" : "Fermer"}
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Publication…" : draft.id ? "Enregistrer" : "Publier la soirée"}
              </Button>
            </div>
          </form>
        ) : (
          day && (
            <div className="space-y-8">
              {/* Soirées */}
              {dayEvents.map((e) => {
                const mine = e.attendance.find((a) => a.employee_id === me.id)?.status;
                const byStatus = (s: Presence) => e.attendance.filter((a) => a.status === s);
                return (
                  <article key={e.id} className="grid gap-5 md:grid-cols-[220px_1fr]">
                    {e.image_url ? (
                      <a href={e.image_url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-2xl border border-gold/30">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={e.image_url} alt={`Flyer ${e.title}`} className="w-full object-cover" />
                      </a>
                    ) : (
                      <div className="grid aspect-[4/5] place-items-center rounded-2xl border border-dashed border-line text-xs text-ash">Pas de flyer</div>
                    )}
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="font-display text-[17px] tracking-[0.14em] text-gold-bright uppercase">{e.title}</h3>
                          {e.start_time && (
                            <p className="mt-1 flex items-center gap-1.5 text-sm text-ash">
                              <Clock size={13} /> {e.start_time}
                            </p>
                          )}
                        </div>
                        {canEdit && (
                          <div className="flex gap-1">
                            <button
                              type="button"
                              className="rounded-full p-2 text-ash transition-colors hover:text-gold"
                              aria-label="Modifier"
                              onClick={() =>
                                setDraft({
                                  id: e.id,
                                  title: e.title,
                                  description: e.description ?? "",
                                  event_date: e.event_date,
                                  start_time: e.start_time ?? "",
                                  kind: normalizeKind(e.kind),
                                  image: null,
                                  existingUrl: e.image_url,
                                  removeImage: false,
                                })
                              }
                            >
                              <PencilSimple size={16} weight="light" />
                            </button>
                            <button type="button" className="rounded-full p-2 text-ash transition-colors hover:text-crimson" aria-label="Supprimer" onClick={() => remove(e)}>
                              <Trash size={16} weight="light" />
                            </button>
                          </div>
                        )}
                      </div>
                      {e.description && <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-bone/85">{e.description}</p>}

                      <p className="label mt-6">Ma présence</p>
                      <div className="flex flex-wrap gap-2">
                        {PRESENCE.map((p) => (
                          <button
                            key={p.key}
                            type="button"
                            onClick={() => presence(e, p.key)}
                            className={cx(
                              "inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition-all duration-500 ease-orbit active:scale-[0.97]",
                              mine === p.key ? p.tone : "border-line text-ash hover:text-bone",
                            )}
                          >
                            <p.icon size={15} weight={mine === p.key ? "fill" : "light"} /> {p.label}
                          </button>
                        ))}
                      </div>

                      {seeAll && (
                      <div className="mt-5 space-y-2 text-sm">
                        {PRESENCE.map((p) => {
                          const list = byStatus(p.key);
                          if (!list.length) return null;
                          return (
                            <div key={p.key} className="flex flex-wrap items-center gap-1.5">
                              <span className="mr-1 w-20 text-xs text-ash">{p.label}s</span>
                              {list.map((a) => (
                                <span key={a.employee_id} className={cx("rounded-full border px-2.5 py-0.5 text-xs", p.tone)}>
                                  {staff[a.employee_id] ?? "Ancien employé"}
                                </span>
                              ))}
                            </div>
                          );
                        })}
                        {!e.attendance.length && <p className="text-xs text-ash">Personne n&apos;a encore répondu.</p>}
                      </div>
                      )}
                    </div>
                  </article>
                );
              })}

              {canEdit && (
                <Button variant="outline" onClick={() => setDraft(newDraft(day))} icon={<Plus size={13} />}>
                  Créer une soirée ce jour
                </Button>
              )}

              {/* Réservations du jour */}
              {seeResas && (
              <section>
                <h3 className="rule-title mb-4">Réservations</h3>
                {!dayResas.length ? (
                  <p className="text-sm text-ash">Aucune réservation ce jour.</p>
                ) : (
                  <ul className="space-y-2">
                    {dayResas.map((r) => {
                      const st = RESA_STATUS[r.status as ResaStatus];
                      return (
                        <li key={r.id} className="flex items-center gap-4 rounded-xl border border-line/70 bg-ink/40 px-4 py-3">
                          <span className={cx("h-8 w-1 rounded-full", CAT_COLOR[r.category ?? ""] ?? "bg-ash")} />
                          <span className="font-display text-sm text-gold-bright">{timeFr(r.starts_at)}</span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm text-bone">{r.space}</span>
                            <span className="block truncate text-xs text-ash">
                              {r.customer_name} · {r.guests} pers. · {r.duration_min} min
                            </span>
                          </span>
                          {st && <Badge tone={st.tone}>{st.label}</Badge>}
                          <span className="hidden text-sm text-crimson sm:inline">{Number(r.price) > 0 ? money(r.price) : "Devis"}</span>
                        </li>
                      );
                    })}
                  </ul>
                )}
                {can(me, "reservations") && (
                  <Link href="/reservations" className="mt-4 inline-block text-xs text-gold/80 transition-colors hover:text-gold">
                    Gérer les réservations
                  </Link>
                )}
              </section>
              )}
            </div>
          )
        )}
      </Modal>
    </>
  );
}
