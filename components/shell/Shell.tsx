"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  CashRegister,
  CalendarStar,
  CalendarDots,
  IdentificationCard,
  Receipt,
  Handshake,
  Invoice,
  Coins,
  Scales,
  UsersThree,
  SlidersHorizontal,
  SignOut,
} from "@phosphor-icons/react";
import { NAV } from "@/lib/nav";
import { LEVELS } from "@/lib/catalog";
import type { Me } from "@/lib/types";
import { OrbitMark, Wordmark } from "@/components/Logo";
import { ToastProvider, cx } from "@/components/ui";

const ICONS: Record<string, React.ElementType> = {
  "/caisse": CashRegister,
  "/reservations": CalendarStar,
  "/cartes": IdentificationCard,
  "/ventes": Receipt,
  "/calendrier": CalendarDots,
  "/partenaires": Handshake,
  "/charges": Invoice,
  "/salaires": Coins,
  "/compta": Scales,
  "/equipe": UsersThree,
  "/reglages": SlidersHorizontal,
};

const GROUPS = [
  { key: "service", label: "Service" },
  { key: "gestion", label: "Gestion" },
  { key: "direction", label: "Direction" },
] as const;

function NavList({ level, onNavigate, stagger }: { level: number; onNavigate?: () => void; stagger?: boolean }) {
  const pathname = usePathname();
  let i = 0;
  return (
    <nav className="flex flex-col gap-7">
      {GROUPS.map((g) => {
        const items = NAV.filter((n) => n.group === g.key && n.level <= level);
        if (!items.length) return null;
        return (
          <div key={g.key}>
            <p className="mb-2 px-3 text-[10px] tracking-[0.3em] text-ash/70 uppercase">{g.label}</p>
            <ul className="flex flex-col gap-0.5">
              {items.map((n) => {
                const Icon = ICONS[n.href];
                const active = pathname === n.href || pathname.startsWith(n.href + "/");
                const delay = stagger ? { animationDelay: `${80 + i++ * 45}ms` } : undefined;
                return (
                  <li key={n.href} className={stagger ? "animate-rise" : undefined} style={delay}>
                    <Link
                      href={n.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={cx(
                        "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-all duration-500 ease-orbit",
                        active ? "bg-gold/10 text-gold-bright" : "text-ash hover:bg-white/3 hover:text-bone",
                      )}
                    >
                      {active && <span className="absolute left-0 top-1/2 h-5 w-px -translate-y-1/2 bg-gold" />}
                      <Icon size={19} weight={active ? "regular" : "light"} />
                      <span>{n.label}</span>
                      {active && <span className="ml-auto size-1.5 rotate-45 bg-crimson" />}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

function UserCard({ me }: { me: Me }) {
  return (
    <div className="rounded-2xl border border-line bg-ink/50 p-3">
      <div className="flex items-center gap-3">
        <div className="grid size-9 shrink-0 place-items-center rounded-full border border-gold/40 font-display text-[11px] text-gold">
          {me.full_name.slice(0, 2).toUpperCase()}
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm text-bone">{me.full_name}</p>
          <p className="truncate text-[11px] text-ash">
            {me.grade?.name ?? "Sans grade"} · {LEVELS[me.level] ?? "—"}
          </p>
        </div>
        <form action="/auth/signout" method="post" className="ml-auto">
          <button type="submit" className="rounded-full p-2 text-ash transition-colors hover:text-crimson" aria-label="Se déconnecter" title="Se déconnecter">
            <SignOut size={18} weight="light" />
          </button>
        </form>
      </div>
    </div>
  );
}

export function Shell({ me, children }: { me: Me; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
  }, [open]);

  return (
    <ToastProvider>
      <div className="relative z-[2] min-h-[100dvh] lg:pl-[272px]">
        {/* Rail desktop */}
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-[272px] flex-col border-r border-line/70 bg-coal/90 px-4 pb-4 pt-7 lg:flex">
          <Link href="/caisse" className="mb-10 flex items-center gap-3 px-2">
            <OrbitMark size={38} spin />
            <div className="leading-none">
              <Wordmark className="text-[17px]" />
              <p className="mt-1.5 text-[9px] tracking-[0.36em] text-gold/60">COMPTA · NEW SANTOS</p>
            </div>
          </Link>
          <div className="-mx-1 flex-1 overflow-y-auto px-1">
            <NavList level={me.level} />
          </div>
          <UserCard me={me} />
        </aside>

        {/* Barre mobile flottante */}
        <div className="sticky top-0 z-30 px-3 pt-3 lg:hidden">
          <div className="flex items-center justify-between rounded-full border border-line bg-coal/85 py-2 pl-3 pr-2 backdrop-blur-xl">
            <Link href="/caisse" className="flex items-center gap-2.5">
              <OrbitMark size={28} />
              <Wordmark className="text-[13px]" />
            </Link>
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
              aria-expanded={open}
              className="relative grid size-10 place-items-center rounded-full bg-white/5"
            >
              <span className={cx("absolute h-px w-4 bg-bone transition-transform duration-500 ease-orbit", open ? "rotate-45" : "-translate-y-[3px]")} />
              <span className={cx("absolute h-px w-4 bg-bone transition-transform duration-500 ease-orbit", open ? "-rotate-45" : "translate-y-[3px]")} />
            </button>
          </div>
        </div>
        {open && (
          <div className="fixed inset-0 z-20 flex flex-col overflow-y-auto bg-ink/90 px-5 pb-6 pt-24 backdrop-blur-2xl lg:hidden">
            <div className="flex-1">
              <NavList level={me.level} stagger onNavigate={() => setOpen(false)} />
            </div>
            <div className="mt-8">
              <UserCard me={me} />
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-[1500px] px-4 pb-24 pt-8 md:px-8 lg:px-12 lg:pb-12 lg:pt-12">{children}</main>
      </div>
    </ToastProvider>
  );
}
