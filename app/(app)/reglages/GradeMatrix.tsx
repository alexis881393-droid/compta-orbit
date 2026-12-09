"use client";

import { useEffect, useState } from "react";
import { Check, PencilSimple } from "@phosphor-icons/react";
import { setGradePerms } from "./actions";
import { PERMISSIONS, type PermGroup } from "@/lib/permissions";
import type { Grade } from "@/lib/types";
import { cx, useToast } from "@/components/ui";

const GROUPS: { key: PermGroup; label: string }[] = [
  { key: "pages", label: "Pages" },
  { key: "actions", label: "Actions" },
];

/** Tableau grades × droits : une case cochée = le grade a ce droit. */
export function GradeMatrix({ grades, onEdit }: { grades: Grade[]; onEdit: (g: Grade) => void }) {
  const toast = useToast();
  const [perms, setPerms] = useState<Record<string, string[]>>({});
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    setPerms(Object.fromEntries(grades.map((g) => [g.id, g.permissions ?? []])));
  }, [grades]);

  async function toggle(g: Grade, key: string) {
    if (g.is_admin) return;
    const before = perms[g.id] ?? [];
    const next = before.includes(key) ? before.filter((k) => k !== key) : [...before, key];
    setPerms((p) => ({ ...p, [g.id]: next }));
    setSaving(`${g.id}:${key}`);
    const res = await setGradePerms(g.id, next);
    setSaving(null);
    if (!res.ok) {
      setPerms((p) => ({ ...p, [g.id]: before }));
      toast(res.error, "err");
    }
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-gold/20 bg-coal">
      <table className="w-full min-w-[640px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-line">
            <th className="sticky left-0 z-[1] bg-coal px-5 py-4 text-left text-[10px] font-normal tracking-[0.2em] text-ash uppercase">Droit</th>
            {grades.map((g) => (
              <th key={g.id} className="px-3 py-4 text-center align-bottom font-normal">
                <button
                  type="button"
                  onClick={() => onEdit(g)}
                  className="group inline-flex flex-col items-center gap-1.5"
                  title="Renommer ou supprimer le grade"
                >
                  <span className={cx("font-display text-[11px] tracking-[0.14em] uppercase", g.is_admin ? "text-crimson" : "text-gold-bright")}>{g.name}</span>
                  <PencilSimple size={12} className="text-ash transition-colors duration-300 ease-orbit group-hover:text-gold" />
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {GROUPS.map((grp) => (
            <GroupRows key={grp.key} label={grp.label} colSpan={grades.length + 1}>
              {PERMISSIONS.filter((p) => p.group === grp.key).map((p) => (
                <tr key={p.key} className="border-b border-line/40 transition-colors duration-200 hover:bg-white/[0.02]">
                  <td className="sticky left-0 z-[1] bg-coal px-5 py-2.5 text-bone">{p.label}</td>
                  {grades.map((g) => {
                    const on = g.is_admin || (perms[g.id] ?? []).includes(p.key);
                    const busy = saving === `${g.id}:${p.key}`;
                    return (
                      <td key={g.id} className="px-3 py-2.5 text-center">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={on}
                          aria-label={`${p.label} pour ${g.name}`}
                          disabled={!!g.is_admin || busy}
                          onClick={() => toggle(g, p.key)}
                          className={cx(
                            "inline-grid size-6 place-items-center rounded-md border transition-all duration-300 ease-orbit",
                            on ? "border-gold bg-gold text-ink" : "border-line bg-ink/60 text-transparent hover:border-gold/50",
                            g.is_admin && "cursor-not-allowed opacity-60",
                            busy && "animate-pulse",
                          )}
                        >
                          <Check size={13} weight="bold" />
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </GroupRows>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function GroupRows({ label, colSpan, children }: { label: string; colSpan: number; children: React.ReactNode }) {
  return (
    <>
      <tr>
        <td colSpan={colSpan} className="px-5 pb-2 pt-5">
          <span className="flex items-center gap-2 font-display text-[10px] tracking-[0.28em] text-gold uppercase">
            <span className="size-1.5 rotate-45 bg-crimson" />
            {label}
          </span>
        </td>
      </tr>
      {children}
    </>
  );
}
