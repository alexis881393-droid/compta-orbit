"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "@phosphor-icons/react";
import { PERIODS, periodRange, type PeriodKey } from "@/lib/format";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");
export { cx };

/* ---------- En-tête de page ---------- */
export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <header className="animate-rise mb-10 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
      <div>
        <h1 className="font-display text-[26px] leading-tight tracking-[0.22em] text-gilded uppercase md:text-[34px]">
          {title}
        </h1>
        {subtitle && <p className="mt-3 max-w-[62ch] text-sm text-ash">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
    </header>
  );
}

export function SectionTitle({ children, className }: { children: React.ReactNode; className?: string }) {
  return <h2 className={cx("rule-title mb-5", className)}>{children}</h2>;
}

/* ---------- Panneau double bezel ---------- */
export function Panel({
  children,
  className,
  coreClassName,
}: {
  children: React.ReactNode;
  className?: string;
  coreClassName?: string;
}) {
  return (
    <div className={cx("bezel", className)}>
      <div className={cx("bezel-core h-full p-5 md:p-6", coreClassName)}>{children}</div>
    </div>
  );
}

/* ---------- Boutons ---------- */
type BtnVariant = "gold" | "ghost" | "crimson" | "outline";
const BTN: Record<BtnVariant, string> = {
  gold: "bg-gold text-ink hover:bg-gold-bright",
  crimson: "bg-crimson text-bone hover:bg-[#e23b51]",
  outline: "border border-gold/40 text-gold hover:border-gold hover:bg-gold/10",
  ghost: "text-ash hover:text-bone hover:bg-white/5",
};

export function Button({
  variant = "gold",
  size = "md",
  icon,
  className,
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: BtnVariant;
  size?: "sm" | "md";
  icon?: React.ReactNode;
}) {
  return (
    <button
      {...rest}
      className={cx(
        "group inline-flex items-center justify-center gap-2.5 rounded-full font-medium transition-all duration-500 ease-orbit active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45",
        size === "md" ? "px-5 py-2.5 text-sm" : "px-3.5 py-1.5 text-xs",
        BTN[variant],
        className,
      )}
    >
      {children}
      {icon && (
        <span
          className={cx(
            "grid place-items-center rounded-full transition-transform duration-500 ease-orbit group-hover:translate-x-0.5 group-hover:-translate-y-px group-hover:scale-105",
            size === "md" ? "-mr-2 size-7" : "-mr-1.5 size-5",
            variant === "gold" ? "bg-ink/10" : "bg-white/8",
          )}
        >
          {icon}
        </span>
      )}
    </button>
  );
}

/* ---------- Champs ---------- */
export function Field({
  label,
  children,
  className,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
  hint?: string;
}) {
  return (
    <label className={cx("block", className)}>
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs text-ash/80">{hint}</span>}
    </label>
  );
}

/* ---------- Badges ---------- */
export type Tone = "gold" | "crimson" | "jade" | "ash" | "silver";
const TONES: Record<Tone, string> = {
  gold: "border-gold/40 text-gold bg-gold/8",
  crimson: "border-crimson/50 text-[#ff7d8e] bg-crimson/10",
  jade: "border-jade/40 text-jade bg-jade/8",
  ash: "border-ash/30 text-ash bg-white/3",
  silver: "border-[#c9cad0]/40 text-[#dcdde2] bg-white/5",
};
export function Badge({ tone = "gold", children }: { tone?: Tone; children: React.ReactNode }) {
  return (
    <span className={cx("inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] tracking-[0.14em] uppercase whitespace-nowrap", TONES[tone])}>
      {children}
    </span>
  );
}

/* ---------- Sélecteur segmenté ---------- */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  className?: string;
}) {
  return (
    <div className={cx("inline-flex flex-wrap gap-1 rounded-full border border-line bg-ink/60 p-1", className)} role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            "rounded-full px-3.5 py-1.5 text-xs transition-all duration-500 ease-orbit",
            value === o.value ? "bg-gold text-ink" : "text-ash hover:text-bone",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ---------- Choix de période ---------- */
export function PeriodPicker({
  from,
  to,
  onChange,
  presets = ["jour", "semaine", "semaine_prec", "mois", "mois_prec", "annee"],
}: {
  from: string;
  to: string;
  onChange: (r: { from: string; to: string }) => void;
  presets?: PeriodKey[];
}) {
  const active = PERIODS.find((p) => {
    const r = periodRange(p.key);
    return r.from === from && r.to === to;
  })?.key;
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="flex flex-wrap gap-1 rounded-full border border-line bg-ink/60 p-1">
        {PERIODS.filter((p) => presets.includes(p.key)).map((p) => (
          <button
            key={p.key}
            type="button"
            onClick={() => onChange(periodRange(p.key))}
            className={cx(
              "rounded-full px-3 py-1.5 text-xs transition-all duration-500 ease-orbit",
              active === p.key ? "bg-gold text-ink" : "text-ash hover:text-bone",
            )}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <input type="date" className="field !w-auto !py-1.5 text-xs" value={from} max={to} onChange={(e) => e.target.value && onChange({ from: e.target.value, to })} aria-label="Du" />
        <span className="text-ash">→</span>
        <input type="date" className="field !w-auto !py-1.5 text-xs" value={to} min={from} onChange={(e) => e.target.value && onChange({ from, to: e.target.value })} aria-label="Au" />
      </div>
    </div>
  );
}

/* ---------- Statistique ---------- */
export function Stat({
  label,
  value,
  hint,
  accent = "bone",
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  accent?: "bone" | "gold" | "crimson" | "jade";
}) {
  const color = { bone: "text-bone", gold: "text-gilded", crimson: "text-crimson", jade: "text-jade" }[accent];
  return (
    <Panel>
      <p className="text-[10px] tracking-[0.24em] text-ash uppercase">{label}</p>
      <p className={cx("mt-3 font-display text-xl tracking-wider md:text-2xl", color)}>{value}</p>
      {hint && <p className="mt-2 text-xs text-ash">{hint}</p>}
    </Panel>
  );
}

/* ---------- État vide ---------- */
export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="grid place-items-center rounded-2xl border border-dashed border-line px-6 py-14 text-center">
      <p className="font-display text-xs tracking-[0.3em] text-gold/80 uppercase">{title}</p>
      {children && <div className="mt-3 max-w-[48ch] text-sm text-ash">{children}</div>}
    </div>
  );
}

/* ---------- Modale ---------- */
export function Modal({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);
  if (!mounted || !open) return null;
  return createPortal(
    <div className="fixed inset-0 z-40 grid place-items-center overflow-y-auto bg-black/75 px-4 py-8 backdrop-blur-md" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={cx("frame animate-rise w-full bg-coal p-6 md:p-8", wide ? "max-w-3xl" : "max-w-lg")}>
        <div className="mb-6 flex items-start justify-between gap-4">
          <h2 className="font-display text-sm tracking-[0.28em] text-gilded uppercase">{title}</h2>
          <button type="button" onClick={onClose} className="-m-2 rounded-full p-2 text-ash transition-colors hover:text-bone" aria-label="Fermer">
            <X size={18} weight="light" />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

/* ---------- Toasts ---------- */
type ToastT = { id: number; text: string; tone: "ok" | "err" };
const ToastCtx = createContext<(text: string, tone?: "ok" | "err") => void>(() => {});
export const useToast = () => useContext(ToastCtx);

/* ---------- Confirmation (remplace le confirm() du navigateur) ---------- */
type AskOpts = { title?: string; confirmLabel?: string; cancelLabel?: string; danger?: boolean };
type Ask = (message: string, opts?: AskOpts) => Promise<boolean>;
const ConfirmCtx = createContext<Ask>(async () => false);
/** const ask = useConfirm(); if (!(await ask("Supprimer ?"))) return; */
export const useConfirm = () => useContext(ConfirmCtx);

function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<{ message: string; opts: AskOpts; resolve: (v: boolean) => void } | null>(null);
  const ask = useCallback<Ask>((message, opts = {}) => new Promise<boolean>((resolve) => setState({ message, opts, resolve })), []);
  const close = useCallback(
    (v: boolean) =>
      setState((s) => {
        s?.resolve(v);
        return null;
      }),
    [],
  );
  const onClose = useCallback(() => close(false), [close]);
  return (
    <ConfirmCtx.Provider value={ask}>
      {children}
      <Modal open={!!state} onClose={onClose} title={state?.opts.title ?? "Confirmation"}>
        {state && (
          <div className="space-y-6">
            <p className="text-sm leading-relaxed text-bone/85">{state.message}</p>
            <div className="flex justify-end gap-3">
              <Button type="button" variant="ghost" onClick={onClose}>
                {state.opts.cancelLabel ?? "Fermer"}
              </Button>
              <Button type="button" variant={state.opts.danger ? "crimson" : "gold"} autoFocus onClick={() => close(true)}>
                {state.opts.confirmLabel ?? "Confirmer"}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </ConfirmCtx.Provider>
  );
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastT[]>([]);
  const seq = useRef(0);
  const push = useCallback((text: string, tone: "ok" | "err" = "ok") => {
    const id = ++seq.current;
    setItems((s) => [...s, { id, text, tone }]);
    setTimeout(() => setItems((s) => s.filter((t) => t.id !== id)), tone === "err" ? 6000 : 3500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      <ConfirmProvider>{children}</ConfirmProvider>
      <div className="pointer-events-none fixed bottom-5 right-5 z-50 flex w-[min(380px,calc(100vw-2.5rem))] flex-col gap-2" aria-live="polite">
        {items.map((t) => (
          <div
            key={t.id}
            className={cx(
              "animate-rise pointer-events-auto rounded-2xl border bg-coal/95 px-4 py-3 text-sm shadow-[0_20px_50px_-20px_rgba(0,0,0,0.9)]",
              t.tone === "ok" ? "border-gold/40 text-bone" : "border-crimson/60 text-[#ffb3bd]",
            )}
          >
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/* ---------- Barre horizontale ---------- */
export function Bar({ value, max, tone = "gold" }: { value: number; max: number; tone?: "gold" | "crimson" }) {
  const pct = max > 0 ? Math.max(2, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/5">
      <div
        className={cx("h-full origin-left rounded-full transition-transform duration-700 ease-orbit", tone === "gold" ? "bg-gradient-to-r from-gold-deep to-gold-bright" : "bg-gradient-to-r from-crimson-deep to-crimson")}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
