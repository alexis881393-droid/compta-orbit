import type { TierKey } from "@/lib/types";
import { OrbitMark } from "@/components/Logo";
import { cx } from "@/components/ui";

const SKIN: Record<TierKey, { bg: string; text: string; border: string }> = {
  silver: {
    bg: "linear-gradient(135deg,#9a9ca3 0%,#e9eaee 28%,#b7b9c0 50%,#f4f5f7 70%,#8d8f96 100%)",
    text: "text-[#26272b]",
    border: "border-white/40",
  },
  gold: {
    bg: "linear-gradient(135deg,#9b7a39 0%,#e7cf8a 26%,#f7e6b0 42%,#c9a454 62%,#8a6a2e 100%)",
    text: "text-[#2a1f0b]",
    border: "border-[#fff3cf]/50",
  },
  black: {
    bg: "linear-gradient(135deg,#050505 0%,#1b1a18 40%,#2b2823 52%,#0e0e0d 70%,#030303 100%)",
    text: "text-gold",
    border: "border-gold/60",
  },
};

/** Carte physique, inspirée de l'affiche « Rejoignez le cercle ». */
export function MemberCardVisual({
  tier,
  label,
  holder,
  number,
  className,
}: {
  tier: TierKey;
  label: string;
  holder?: string;
  number?: string;
  className?: string;
}) {
  const s = SKIN[tier];
  return (
    <div
      className={cx("relative aspect-[1.586] w-full overflow-hidden rounded-[14px] border shadow-[0_30px_60px_-25px_rgba(0,0,0,0.95)]", s.border, s.text, className)}
      style={{ background: s.bg }}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-40 mix-blend-overlay"
        style={{ background: "repeating-linear-gradient(100deg, rgba(255,255,255,.18) 0 1px, transparent 1px 4px)" }}
      />
      <div className="relative flex h-full flex-col justify-between p-[7%]">
        <div className="flex items-center gap-2">
          <OrbitMark size={22} />
          <span className="font-display text-[11px] tracking-[0.34em]">L&apos;ORBIT</span>
        </div>
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0 text-[10px] leading-tight tracking-[0.14em] opacity-80">
            {holder && <p className="truncate uppercase">{holder}</p>}
            {number && <p className="mt-0.5 font-display">{number}</p>}
          </div>
          <span className="font-display text-[clamp(14px,2.2vw,22px)] tracking-[0.2em] uppercase">{label}</span>
        </div>
      </div>
    </div>
  );
}
