"use client";

import { useEffect, useMemo, useState } from "react";
import { CaretLeft, CaretRight } from "@phosphor-icons/react";
import { monthEvents } from "./actions";
import type { PublicEvent } from "@/lib/tablette";
import { addDays, fromInputDate, toInputDate } from "@/lib/format";
import { cx } from "@/components/ui";

const WEEKDAYS = ["L", "M", "M", "J", "V", "S", "D"];

/** Choix du jour dans la fenêtre de réservation : mois en cours, soirées marquées. */
export function MiniCalendar({ value, onChange, clubOnly }: { value: string; onChange: (day: string) => void; clubOnly?: boolean }) {
  const today = toInputDate(new Date());
  const [month, setMonth] = useState(() => {
    const d = fromInputDate(value || today);
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [events, setEvents] = useState<PublicEvent[]>([]);

  const cells = useMemo(() => {
    const start = addDays(month, -((month.getDay() + 6) % 7));
    return Array.from({ length: 42 }, (_, i) => addDays(start, i));
  }, [month]);

  useEffect(() => {
    let live = true;
    monthEvents(toInputDate(cells[0]), toInputDate(cells[41])).then((r) => live && r.ok && setEvents(r.data));
    return () => {
      live = false;
    };
  }, [cells]);

  const byDay = useMemo(() => {
    const m = new Map<string, PublicEvent[]>();
    events.forEach((e) => m.set(e.event_date, [...(m.get(e.event_date) ?? []), e]));
    return m;
  }, [events]);

  const isCurrentMonth = month.getFullYear() === new Date().getFullYear() && month.getMonth() === new Date().getMonth();

  return (
    <div className="rounded-2xl border border-line/70 bg-ink/50 p-3 md:p-4">
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          disabled={isCurrentMonth}
          className="rounded-full p-2.5 text-ash hover:text-bone disabled:opacity-30"
          aria-label="Mois précédent"
          onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
        >
          <CaretLeft size={16} />
        </button>
        <span className="font-display text-[12px] tracking-[0.2em] text-bone uppercase">
          {month.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}
        </span>
        <button type="button" className="rounded-full p-2.5 text-ash hover:text-bone" aria-label="Mois suivant" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>
          <CaretRight size={16} />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1">
        {WEEKDAYS.map((w, i) => (
          <span key={i} className="py-1 text-center text-[10px] tracking-[0.2em] text-ash">{w}</span>
        ))}
        {cells.map((d) => {
          const k = toInputDate(d);
          const evs = byDay.get(k) ?? [];
          const club = evs.some((e) => e.kind === "club");
          const off = k < today || d.getMonth() !== month.getMonth() || (clubOnly && !club);
          return (
            <button
              key={k}
              type="button"
              disabled={off}
              onClick={() => onChange(k)}
              title={evs.map((e) => e.title).join(" · ") || undefined}
              className={cx(
                "relative flex aspect-square flex-col items-center justify-center rounded-xl border text-sm transition-all duration-300 ease-orbit disabled:pointer-events-none",
                k === value ? "border-gold bg-gold text-ink" : club ? "border-gold/40 bg-gold/[0.07] text-gold-bright hover:border-gold" : "border-transparent text-bone hover:border-gold/40",
                off && "opacity-25",
              )}
            >
              {d.getDate()}
              {evs.length > 0 && <span className={cx("absolute bottom-1.5 size-1 rotate-45", k === value ? "bg-ink" : club ? "bg-crimson" : "bg-gold")} />}
            </button>
          );
        })}
      </div>
      <p className="mt-3 flex items-center gap-2 text-[11px] text-ash">
        <span className="size-1.5 rotate-45 bg-crimson" /> Soirée boîte de nuit
        {clubOnly && <span className="ml-auto">Espaces VIP : soirs de soirée uniquement</span>}
      </p>
    </div>
  );
}
