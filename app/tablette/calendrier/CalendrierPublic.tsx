"use client";

import { useEffect, useMemo, useState } from "react";
import { CaretLeft, CaretRight, Crown, DoorOpen, Champagne } from "@phosphor-icons/react";
import { monthEvents } from "../actions";
import { BookingModal, type CardPerks } from "../BookingModal";
import type { PublicEvent } from "@/lib/tablette";
import type { Product } from "@/lib/types";
import { addDays, fromInputDate, toInputDate } from "@/lib/format";
import { Button, cx, useToast } from "@/components/ui";
import { EVENT_KIND, allowedCategories, productAllowed } from "@/lib/tablette-rules";

const WEEKDAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

export function CalendrierPublic({ products, loggedIn, card }: { products: Product[]; loggedIn: boolean; card: CardPerks }) {
  const toast = useToast();
  const today = toInputDate(new Date());
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [events, setEvents] = useState<PublicEvent[]>([]);
  const [day, setDay] = useState(today);
  const [booking, setBooking] = useState(false);

  const cells = useMemo(() => {
    const first = new Date(month);
    const start = addDays(first, -((first.getDay() + 6) % 7));
    return Array.from({ length: 42 }, (_, i) => addDays(start, i));
  }, [month]);

  useEffect(() => {
    let live = true;
    monthEvents(toInputDate(cells[0]), toInputDate(cells[41])).then((r) => {
      if (!live) return;
      if (!r.ok) return toast(r.error, "err");
      setEvents(r.data);
    });
    return () => {
      live = false;
    };
  }, [cells, toast]);

  const byDay = useMemo(() => {
    const m = new Map<string, PublicEvent[]>();
    events.forEach((e) => m.set(e.event_date, [...(m.get(e.event_date) ?? []), e]));
    return m;
  }, [events]);

  const dayEvents = byDay.get(day) ?? [];
  const club = dayEvents.some((e) => e.kind === "club");
  const allowed = allowedCategories(dayEvents);
  const privList = products.filter((p) => p.category === "privatisation" && productAllowed(p, allowed)).map((p) => p.name);
  const past = day < today;
  const has = (c: string) => products.some((p) => p.category === c);

  return (
    <>
      <header className="animate-rise mb-8 flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="font-display text-[26px] tracking-[0.22em] text-gilded uppercase md:text-[34px]">Calendrier</h1>
          <p className="mt-3 max-w-[60ch] text-sm text-ash">
            Choisissez un jour : espaces VIP les soirs de soirée, salles à thème tous les jours, rooftop et club privatisables quand ils sont libres.
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-full border border-line bg-coal/70 p-1">
          <button type="button" className="rounded-full p-3 text-ash hover:text-bone" aria-label="Mois précédent" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>
            <CaretLeft size={16} />
          </button>
          <span className="min-w-[11ch] text-center font-display text-[12px] tracking-[0.2em] text-bone uppercase">
            {month.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}
          </span>
          <button type="button" className="rounded-full p-3 text-ash hover:text-bone" aria-label="Mois suivant" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>
            <CaretRight size={16} />
          </button>
        </div>
      </header>

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="frame bg-coal/40 p-2 md:p-3">
          <div className="grid grid-cols-7 gap-1.5 md:gap-2">
            {WEEKDAYS.map((w) => (
              <div key={w} className="py-2 text-center text-[11px] tracking-[0.2em] text-ash uppercase">{w}</div>
            ))}
            {cells.map((d) => {
              const k = toInputDate(d);
              const evs = byDay.get(k) ?? [];
              const hero = evs.find((e) => e.image_url);
              const inMonth = d.getMonth() === month.getMonth();
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setDay(k)}
                  className={cx(
                    "relative flex min-h-[74px] flex-col overflow-hidden rounded-xl border p-2 text-left transition-all duration-500 ease-orbit md:min-h-[118px] md:rounded-2xl",
                    inMonth ? "bg-onyx/70" : "bg-ink/40 opacity-40",
                    k === day ? "border-gold shadow-[0_0_0_1px_rgba(217,192,127,0.4)]" : evs.length ? "border-gold/30" : "border-line/60 hover:border-gold/30",
                    k < today && "opacity-50",
                  )}
                >
                  {hero && (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={hero.image_url!} alt="" className="absolute inset-0 size-full object-cover opacity-45" />
                      <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/50 to-transparent" />
                    </>
                  )}
                  <span className={cx("relative font-display text-sm", k === today ? "text-crimson" : "text-bone")}>{d.getDate()}</span>
                  {evs.slice(0, 2).map((e) => (
                    <span key={e.id} className="relative mt-auto truncate text-[10px] text-gold-bright md:text-xs">
                      {e.kind === "club" && <span className="mr-1 inline-block size-1.5 rotate-45 bg-crimson align-middle" />}
                      {e.title}
                    </span>
                  ))}
                </button>
              );
            })}
          </div>
        </div>

        <aside className="space-y-5">
          <p className="font-display text-[14px] tracking-[0.18em] text-gold-bright capitalize">
            {fromInputDate(day).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}
          </p>

          {dayEvents.map((e) => (
            <article key={e.id} className="frame overflow-hidden bg-coal">
              {e.image_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={e.image_url} alt={`Flyer ${e.title}`} className="aspect-[4/3] w-full object-cover" />
              )}
              <div className="space-y-2 p-5">
                <p className="text-xs text-crimson">{EVENT_KIND[e.kind]}{e.start_time ? ` · ${e.start_time}` : ""}</p>
                <h3 className="font-display text-[15px] tracking-[0.14em] text-bone uppercase">{e.title}</h3>
                {e.description && <p className="whitespace-pre-line text-sm leading-relaxed text-ash">{e.description}</p>}
              </div>
            </article>
          ))}
          {!dayEvents.length && <p className="text-sm text-ash">Pas de soirée prévue ce jour-là.</p>}

          {!past && (
            <div className="space-y-3 rounded-2xl border border-line/70 bg-coal/60 p-5">
              <p className="text-[11px] tracking-[0.24em] text-ash uppercase">Réservable ce jour</p>
              <ul className="space-y-2.5 text-sm">
                {club && has("vip") && (
                  <li className="flex items-center gap-3 text-bone"><Crown size={18} weight="light" className="text-gold" /> Espaces VIP pour la soirée</li>
                )}
                {has("salle") && (
                  <li className="flex items-center gap-3 text-bone"><DoorOpen size={18} weight="light" className="text-gold" /> Salles à thème</li>
                )}
                {privList.length > 0 && (
                  <li className="flex items-center gap-3 text-bone"><Champagne size={18} weight="light" className="text-gold" /> {privList.join(" et ")} privatisable{privList.length > 1 ? "s" : ""}, sur devis</li>
                )}
              </ul>
              <Button onClick={() => setBooking(true)} className="mt-2 w-full py-3.5 text-base">
                Réserver ce jour
              </Button>
            </div>
          )}
        </aside>
      </div>

      <BookingModal open={booking} onClose={() => setBooking(false)} day={day} products={products} loggedIn={loggedIn} card={card} />
    </>
  );
}
