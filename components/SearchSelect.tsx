"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CaretDown, Check, MagnifyingGlass, X } from "@phosphor-icons/react";
import { cx } from "@/components/ui";

export type SearchOption = {
  value: string;
  label: string;
  /** Texte additionnel pris en compte par la recherche (ex. téléphone). */
  keywords?: string;
  /** Élément affiché à droite de la ligne (badge, remise…). */
  meta?: ReactNode;
};

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

/**
 * Liste déroulante avec recherche, dans la DA (noir, or).
 * Le menu est rendu dans un portail pour ne pas être coupé par le ticket,
 * et s'ouvre vers le haut s'il manque de place en dessous.
 */
export function SearchSelect({
  value,
  onChange,
  options,
  emptyLabel,
  placeholder = "Rechercher…",
  ariaLabel,
}: {
  value: string;
  onChange: (v: string) => void;
  options: SearchOption[];
  emptyLabel: string;
  placeholder?: string;
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState<{ left: number; width: number; top?: number; bottom?: number; maxH: number } | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);

  const selected = options.find((o) => o.value === value);

  const items = useMemo(() => {
    const s = norm(q.trim());
    const all: SearchOption[] = [{ value: "", label: emptyLabel }, ...options];
    if (!s) return all;
    return options.filter((o) => norm(`${o.label} ${o.keywords ?? ""}`).includes(s));
  }, [q, options, emptyLabel]);

  function place() {
    const r = trigger.current?.getBoundingClientRect();
    if (!r) return;
    const width = Math.max(r.width, 260);
    const left = Math.min(r.left, window.innerWidth - width - 8);
    const below = window.innerHeight - r.bottom - 12;
    const above = r.top - 12;
    if (below >= 260 || below >= above) setPos({ left, width, top: r.bottom + 6, maxH: Math.min(360, below) });
    else setPos({ left, width, bottom: window.innerHeight - r.top + 6, maxH: Math.min(360, above) });
  }

  useLayoutEffect(() => {
    if (!open) return;
    place();
    input.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!menu.current?.contains(t) && !trigger.current?.contains(t)) setOpen(false);
    };
    const onMove = () => place();
    window.addEventListener("mousedown", onDown);
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, true);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, true);
    };
  }, [open]);

  useEffect(() => {
    list.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function openMenu() {
    setQ("");
    setActive(0);
    setOpen(true);
  }

  function pick(v: string) {
    onChange(v);
    setOpen(false);
    trigger.current?.focus();
  }

  function onKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, items.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const it = items[active];
      if (it) pick(it.value);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      trigger.current?.focus();
    }
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={(e) => {
          if (!open && (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            openMenu();
          }
        }}
        className={cx("field group flex items-center gap-2 !py-2 text-left", open && "!border-gold")}
      >
        <span className={cx("min-w-0 flex-1 truncate", selected ? "text-bone" : "text-ash")}>{selected?.label ?? emptyLabel}</span>
        {selected && (
          <span
            role="button"
            tabIndex={-1}
            aria-label="Retirer"
            onClick={(e) => {
              e.stopPropagation();
              onChange("");
            }}
            className="grid size-5 shrink-0 place-items-center rounded-full text-ash transition-colors duration-300 ease-orbit hover:bg-white/5 hover:text-crimson"
          >
            <X size={11} />
          </span>
        )}
        <CaretDown size={13} className={cx("shrink-0 text-gold/70 transition-transform duration-500 ease-orbit", open && "rotate-180")} />
      </button>

      {open &&
        pos &&
        createPortal(
          <div
            ref={menu}
            onKeyDown={onKey}
            style={{ left: pos.left, width: pos.width, top: pos.top, bottom: pos.bottom }}
            className="fixed z-50 rounded-2xl border border-gold/25 bg-white/[0.03] p-1 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.9)] animate-rise [animation-duration:.35s]"
          >
            <div className="flex flex-col overflow-hidden rounded-[calc(1rem-4px)] bg-coal shadow-[inset_0_1px_0_rgba(242,223,166,0.08)]" style={{ maxHeight: pos.maxH }}>
              <div className="relative border-b border-line/70 p-2">
                <MagnifyingGlass size={14} className="pointer-events-none absolute left-4.5 top-1/2 -translate-y-1/2 text-gold/60" />
                <input
                  ref={input}
                  value={q}
                  onChange={(e) => {
                    setQ(e.target.value);
                    setActive(0);
                  }}
                  placeholder={placeholder}
                  className="w-full rounded-lg bg-ink/80 py-2 pl-8 pr-3 text-sm text-bone outline-none placeholder:text-ash/60 focus:ring-1 focus:ring-gold/40"
                />
              </div>
              <ul ref={list} role="listbox" className="min-h-0 flex-1 overflow-y-auto p-1">
                {!items.length && <li className="px-3 py-4 text-center text-xs text-ash">Aucun résultat pour « {q} »</li>}
                {items.map((o, i) => {
                  const isSel = o.value === value;
                  return (
                    <li
                      key={o.value || "__none"}
                      data-i={i}
                      role="option"
                      aria-selected={isSel}
                      onMouseEnter={() => setActive(i)}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => pick(o.value)}
                      className={cx(
                        "flex cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors duration-200 ease-orbit",
                        i === active ? "bg-gold/10 text-bone" : "text-bone/85",
                        !o.value && "text-ash",
                      )}
                    >
                      <span className={cx("size-1.5 shrink-0 rotate-45", isSel ? "bg-crimson" : "bg-transparent")} />
                      <span className="min-w-0 flex-1 truncate">{o.label}</span>
                      {o.meta}
                      {isSel && <Check size={13} className="shrink-0 text-gold" />}
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
