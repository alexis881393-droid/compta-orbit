"use client";

import { CalendarBlank } from "@phosphor-icons/react";
import { weekLabel, type WeekRef } from "@/lib/weeks";
import { cx } from "@/components/ui";

/** Choix de la semaine (semaine en cours ou semaine clôturée). */
export function WeekPicker({
  weeks,
  value,
  onChange,
  className,
}: {
  weeks: WeekRef[];
  value: string;
  onChange: (w: WeekRef) => void;
  className?: string;
}) {
  return (
    <label className={cx("relative inline-flex items-center", className)}>
      <CalendarBlank size={15} className="pointer-events-none absolute left-3.5 text-gold/70" />
      <select
        aria-label="Semaine"
        className="field !w-auto min-w-[260px] !rounded-full !py-2 !pl-10"
        value={value}
        onChange={(e) => {
          const w = weeks.find((x) => x.id === e.target.value);
          if (w) onChange(w);
        }}
      >
        {weeks.map((w) => (
          <option key={w.id} value={w.id}>
            {weekLabel(w)}
          </option>
        ))}
      </select>
    </label>
  );
}
