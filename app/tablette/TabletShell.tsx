"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { LS_CLIENT, resumeDone } from "@/lib/session-bridge";
import { CalendarBlank, IdentificationCard, Martini, Sparkle, UserCircle } from "@phosphor-icons/react";
import { OrbitMark } from "@/components/Logo";
import { ToastProvider, cx } from "@/components/ui";
import { AutoRefresh } from "@/components/AutoRefresh";

const LINKS = [
  { href: "/tablette", label: "Soirées", icon: Sparkle },
  { href: "/tablette/carte", label: "La carte", icon: Martini },
  { href: "/tablette/calendrier", label: "Calendrier", icon: CalendarBlank },
  { href: "/tablette/cartes", label: "Cartes membres", icon: IdentificationCard },
];

export function TabletShell({ clientName, children }: { clientName: string | null; children: React.ReactNode }) {
  const pathname = usePathname();
  useEffect(() => {
    if (clientName) resumeDone(LS_CLIENT);
  }, [clientName]);
  const isActive = (href: string) => (href === "/tablette" ? pathname === href : pathname === href || pathname.startsWith(href + "/"));
  return (
    <ToastProvider>
      <AutoRefresh />
      <div className="min-h-[100dvh]">
        <header className="sticky top-0 z-30 border-b border-line/60 bg-ink/85 backdrop-blur-xl">
          <div className="mx-auto flex max-w-[1400px] items-center gap-4 px-4 py-3 md:px-8">
            <Link href="/tablette" className="flex items-center gap-3">
              <OrbitMark size={34} />
              <span className="hidden font-display text-[13px] tracking-[0.4em] text-gilded sm:inline">L&apos;ORBIT</span>
            </Link>
            {clientName ? (
            <nav className="mx-auto flex items-center gap-1 rounded-full border border-line/70 bg-coal/70 p-1">
              {LINKS.map(({ href, label, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  aria-current={isActive(href) ? "page" : undefined}
                  className={cx(
                    "inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm transition-all duration-500 ease-orbit md:px-5",
                    isActive(href) ? "bg-gold text-ink" : "text-ash hover:text-bone",
                  )}
                >
                  <Icon size={17} weight={isActive(href) ? "regular" : "light"} />
                  <span className="hidden md:inline">{label}</span>
                </Link>
              ))}
            </nav>
            ) : (
              <span className="mx-auto" />
            )}
            <Link
              href="/tablette/compte"
              className={cx(
                "inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm transition-all duration-500 ease-orbit",
                pathname.startsWith("/tablette/compte") ? "border-gold text-gold-bright" : "border-line text-bone hover:border-gold/50",
              )}
            >
              <UserCircle size={18} weight="light" />
              <span className="hidden max-w-[14ch] truncate sm:inline">{clientName ?? "Se connecter"}</span>
            </Link>
          </div>
        </header>
        <main className="mx-auto max-w-[1400px] px-4 pb-24 pt-8 md:px-8 md:pt-12">{children}</main>
      </div>
    </ToastProvider>
  );
}
