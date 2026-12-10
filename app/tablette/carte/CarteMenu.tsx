"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Sparkle, X } from "@phosphor-icons/react";
import type { Category, Product } from "@/lib/types";
import { money } from "@/lib/format";
import { cx } from "@/components/ui";

/** Ambiance de chaque chapitre de la carte : couleur de lueur et accroche. */
const CHAPTERS: { key: Category; title: string; tagline: string; glow: string; ink: string }[] = [
  { key: "cocktail", title: "Cocktails", tagline: "Les signatures de L'Orbit, shakées sous les étoiles.", glow: "212,42,64", ink: "#ff6b7d" },
  { key: "sans_alcool", title: "Sans alcool", tagline: "Toute la saveur, zéro gravité.", glow: "70,190,150", ink: "#7fe0bb" },
  { key: "champagne", title: "Champagne", tagline: "Les grandes bulles, servies au seau d'argent.", glow: "231,207,138", ink: "#f2dfa6" },
  { key: "a_partager", title: "À partager", tagline: "À poser au centre de la table, pour toute la tablée.", glow: "222,140,60", ink: "#ffb36b" },
  { key: "dessert", title: "Desserts", tagline: "Pour finir la nuit en douceur.", glow: "214,110,170", ink: "#ff9fd0" },
  { key: "collab", title: "Collab Cerberus", tagline: "Hellhound × Cerberus : l'édition qui brûle.", glow: "255,80,30", ink: "#ff7a45" },
];

type Member = { label: string; pct: number } | null;

const memberPrice = (p: Product, m: Member) => (m && p.is_bar ? Math.round(Number(p.price) * (1 - m.pct / 100)) : null);

/** Médaillon cerclé d'or, anneau qui tourne au survol. */
function Medallion({ p, size, glow, spin, className }: { p: Product; size: number; glow: string; spin?: boolean; className?: string }) {
  return (
    <div className={cx("relative shrink-0", className)} style={className ? undefined : { width: size, height: size }}>
      <div
        className={cx("absolute -inset-[3px] rounded-full opacity-80", spin ? "animate-orbit" : "transition-transform duration-[1400ms] ease-orbit group-hover:rotate-180")}
        style={{ background: `conic-gradient(from 0deg, #f2dfa6, #9b7a39, rgba(${glow},0.9), #d9c07f, #f2dfa6)`, animationDuration: spin ? "9s" : undefined }}
      />
      <div className="absolute inset-0 overflow-hidden rounded-full bg-[radial-gradient(circle_at_50%_30%,#2a2219,#070605_70%)] ring-2 ring-ink">
        {p.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.image_url} alt="" loading="lazy" className="size-full object-cover transition-transform duration-[1200ms] ease-orbit group-hover:scale-110" />
        ) : (
          <div className="grid size-full place-items-center" style={{ color: `rgb(${glow})` }}>
            <Sparkle size={Math.round(size * 0.38)} weight="thin" />
          </div>
        )}
      </div>
    </div>
  );
}

/** Anneaux orbitaux du titre. */
function OrbitRings() {
  const rings = [
    { rx: 46, ry: 16, dur: 38, rev: false, dot: "#d42a40" },
    { rx: 38, ry: 26, dur: 52, rev: true, dot: "#f2dfa6" },
    { rx: 49, ry: 9, dur: 30, rev: false, dot: "#f2dfa6" },
  ];
  return (
    <div className="pointer-events-none absolute inset-0 grid place-items-center" aria-hidden>
      {rings.map((r, i) => (
        <svg
          key={i}
          viewBox="-50 -50 100 100"
          className="animate-orbit absolute h-[150%] w-[min(1200px,130vw)] opacity-70"
          style={{ animationDuration: `${r.dur}s`, animationDirection: r.rev ? "reverse" : "normal", transform: `rotate(${i * 24 - 18}deg)` }}
        >
          <ellipse rx={r.rx} ry={r.ry} fill="none" stroke="url(#ring)" strokeWidth="0.12" />
          <circle cx={r.rx} cy="0" r="0.9" fill={r.dot} />
          <defs>
            <linearGradient id="ring" x1="0" x2="1">
              <stop offset="0" stopColor="#9b7a39" stopOpacity="0" />
              <stop offset="0.5" stopColor="#f2dfa6" stopOpacity="0.9" />
              <stop offset="1" stopColor="#9b7a39" stopOpacity="0" />
            </linearGradient>
          </defs>
        </svg>
      ))}
    </div>
  );
}

export function CarteMenu({ products, member }: { products: Product[]; member: Member }) {
  const chapters = useMemo(() => CHAPTERS.map((c) => ({ ...c, items: products.filter((p) => p.category === c.key) })).filter((c) => c.items.length), [products]);
  const [active, setActive] = useState<Category | null>(chapters[0]?.key ?? null);
  const [open, setOpen] = useState<Product | null>(null);
  const [seen, setSeen] = useState<Set<string>>(new Set());
  const sections = useRef<Record<string, HTMLElement | null>>({});
  const tabs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [bar, setBar] = useState<{ left: number; width: number } | null>(null);

  // Chapitre visible : fait changer la couleur d'ambiance et l'onglet actif ; révèle les produits
  useEffect(() => {
    const spy = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.getAttribute("data-key") as Category)),
      { rootMargin: "-45% 0px -50% 0px" },
    );
    const reveal = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          const k = e.target.getAttribute("data-key")!;
          setSeen((s) => (s.has(k) ? s : new Set(s).add(k)));
        }),
      { threshold: 0.12 },
    );
    Object.values(sections.current).forEach((el) => {
      if (!el) return;
      spy.observe(el);
      reveal.observe(el);
    });
    return () => {
      spy.disconnect();
      reveal.disconnect();
    };
  }, [chapters]);

  // Curseur doré sous l'onglet actif
  useEffect(() => {
    const el = active ? tabs.current[active] : null;
    if (!el) return;
    setBar({ left: el.offsetLeft, width: el.offsetWidth });
    el.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [active]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  const current = CHAPTERS.find((c) => c.key === active) ?? CHAPTERS[0];
  const openChapter = open ? CHAPTERS.find((c) => c.key === open.category) ?? CHAPTERS[0] : null;
  const go = (k: Category) => sections.current[k]?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <>
      {/* Lueur d'ambiance qui suit le chapitre en cours */}
      <div className="pointer-events-none fixed inset-0 z-0 transition-[background] duration-[1400ms] ease-orbit" aria-hidden
        style={{ background: `radial-gradient(60% 50% at 80% 30%, rgba(${current.glow},0.20), transparent 70%), radial-gradient(50% 45% at 10% 85%, rgba(${current.glow},0.12), transparent 70%)` }}
      />
      <div
        className="pointer-events-none fixed inset-0 z-0 opacity-[0.35]"
        aria-hidden
        style={{
          backgroundImage:
            "radial-gradient(1px 1px at 12% 22%, #f2dfa6 50%, transparent 51%), radial-gradient(1px 1px at 72% 12%, #fff 50%, transparent 51%), radial-gradient(1.5px 1.5px at 36% 68%, #f2dfa6 50%, transparent 51%), radial-gradient(1px 1px at 88% 58%, #fff 50%, transparent 51%), radial-gradient(1px 1px at 52% 38%, #fff 50%, transparent 51%), radial-gradient(1.5px 1.5px at 20% 88%, #fff 50%, transparent 51%), radial-gradient(1px 1px at 64% 84%, #f2dfa6 50%, transparent 51%)",
          backgroundSize: "520px 520px",
        }}
      />

      <div className="relative z-[1]">
        {/* Titre */}
        <header className="relative -mt-8 flex h-[min(62vh,560px)] flex-col items-center justify-center overflow-hidden text-center md:-mt-12">
          <OrbitRings />
          <p className="animate-reveal relative text-sm tracking-[0.5em] text-crimson uppercase" style={{ animationDelay: "150ms" }}>L&apos;Orbit · New Santos</p>
          <h1
            className="animate-reveal relative mt-5 bg-[linear-gradient(180deg,#fff6dc_0%,#f2dfa6_35%,#c9a454_70%,#8a6a2e_100%)] bg-clip-text font-display text-[clamp(56px,11vw,168px)] leading-none tracking-[0.18em] text-transparent uppercase"
            style={{ animationDelay: "300ms" }}
          >
            La carte
          </h1>
          <p className="animate-reveal relative mt-6 max-w-[46ch] text-base text-bone/80" style={{ animationDelay: "480ms" }}>
            Cocktails signature, grandes bulles et assiettes à partager, à déguster entre ciel et piste.
          </p>
          {member && (
            <p className="animate-reveal relative mt-6 rounded-full border border-jade/50 bg-jade/10 px-5 py-2 text-sm text-jade" style={{ animationDelay: "620ms" }}>
              Carte {member.label} : −{member.pct} % sur les boissons, prix membre affichés
            </p>
          )}
        </header>

        {/* Chapitres */}
        <nav className="sticky top-[65px] z-20 -mx-4 mb-10 border-y border-line/50 bg-ink/80 px-4 backdrop-blur-xl md:-mx-8 md:px-8">
          <div className="relative mx-auto flex max-w-[1400px] gap-1 overflow-x-auto py-3">
            {bar && (
              <span
                className="absolute bottom-1 h-[2px] rounded-full transition-all duration-700 ease-orbit"
                style={{ left: bar.left, width: bar.width, background: `linear-gradient(90deg, transparent, ${current.ink}, transparent)` }}
              />
            )}
            {chapters.map((c) => (
              <button
                key={c.key}
                ref={(el) => {
                  tabs.current[c.key] = el;
                }}
                type="button"
                onClick={() => go(c.key)}
                className={cx(
                  "shrink-0 rounded-full px-5 py-2.5 font-display text-[11px] tracking-[0.22em] uppercase transition-colors duration-500",
                  active === c.key ? "text-bone" : "text-ash hover:text-bone",
                )}
              >
                {c.title}
              </button>
            ))}
          </div>
        </nav>

        <div className="space-y-28 pb-10">
          {chapters.map((c) => {
            const visible = seen.has(c.key);
            return (
              <section
                key={c.key}
                data-key={c.key}
                ref={(el) => {
                  sections.current[c.key] = el;
                }}
                className="scroll-mt-[140px] grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)] lg:gap-16"
              >
                {/* Titre du chapitre, collé pendant le défilement */}
                <div className="lg:sticky lg:top-[160px] lg:self-start">
                  <div className={cx(visible ? "animate-reveal" : "opacity-0")}>
                    <span className="mb-6 block size-3 rotate-45" style={{ background: c.ink, boxShadow: `0 0 24px 4px rgba(${c.glow},0.6)` }} />
                    <h2 className="font-display text-[clamp(30px,3.3vw,50px)] leading-[1.08] tracking-[0.06em] break-words uppercase" style={{ color: c.ink, textShadow: `0 0 40px rgba(${c.glow},0.35)` }}>
                      {c.title}
                    </h2>
                    <p className="mt-5 max-w-[34ch] text-[15px] leading-relaxed text-bone/75">{c.tagline}</p>
                    <p className="mt-6 text-xs tracking-[0.3em] text-ash uppercase">
                      {c.items.length} création{c.items.length > 1 ? "s" : ""}
                    </p>
                  </div>
                </div>

                {/* Produits */}
                <ul className="space-y-3">
                  {c.items.map((p, k) => {
                    const mp = memberPrice(p, member);
                    return (
                      <li key={p.id} className={cx(visible ? "animate-reveal" : "opacity-0")} style={visible ? { animationDelay: `${120 + k * 90}ms` } : undefined}>
                        <button
                          type="button"
                          onClick={() => setOpen(p)}
                          className="group relative flex w-full items-center gap-4 overflow-hidden rounded-[1.6rem] border border-line/50 bg-coal/55 p-4 text-left transition-all duration-700 ease-orbit hover:-translate-y-0.5 hover:border-transparent active:scale-[0.99] md:gap-7 md:p-5"
                          style={{ ["--g" as string]: c.glow }}
                        >
                          <span
                            className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-700 group-hover:opacity-100"
                            style={{ background: `radial-gradient(120% 140% at 0% 50%, rgba(${c.glow},0.18), transparent 60%)`, boxShadow: `inset 0 0 0 1px rgba(${c.glow},0.45)` }}
                          />
                          <Medallion p={p} size={56} glow={c.glow} className="size-16 sm:size-[92px]" />
                          <span className="relative min-w-0 flex-1">
                            <span className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-3">
                              <span className="font-display text-[15px] tracking-[0.14em] text-bone uppercase md:text-[17px]">{p.name}</span>
                              <span className="mb-1 hidden h-px flex-1 border-b border-dotted border-gold/30 sm:block" />
                              <span className="shrink-0 sm:text-right">
                                {mp !== null ? (
                                  <>
                                    <span className="mr-2 text-xs text-ash line-through">{money(p.price)}</span>
                                    <span className="font-display text-[17px] text-jade">{money(mp)}</span>
                                  </>
                                ) : (
                                  <span className="bg-[linear-gradient(180deg,#fff6dc,#d9c07f)] bg-clip-text font-display text-[17px] text-transparent md:text-[19px]">{money(p.price)}</span>
                                )}
                              </span>
                            </span>
                            {p.description && <span className="mt-2 block text-sm leading-relaxed text-ash">{p.description}</span>}
                            {p.badges.length > 0 && (
                              <span className="mt-3 flex flex-wrap gap-1.5">
                                {p.badges.map((b) => (
                                  <span key={b} className="rounded-full border px-2.5 py-0.5 text-[10px] tracking-[0.12em] uppercase" style={{ borderColor: `rgba(${c.glow},0.5)`, color: c.ink }}>
                                    {b}
                                  </span>
                                ))}
                              </span>
                            )}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>

        <p className="pb-8 pt-16 text-center text-xs tracking-[0.3em] text-ash/70 uppercase">L&apos;abus d&apos;alcool est dangereux pour la santé · À consommer avec modération</p>
      </div>

      {/* Fiche produit */}
      {open && openChapter && (
        <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink/80 px-4 py-10 backdrop-blur-xl" onMouseDown={(e) => e.target === e.currentTarget && setOpen(null)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label={open.name}
            className="animate-reveal relative grid w-full max-w-4xl items-center gap-10 overflow-hidden rounded-[2.2rem] border border-line/60 bg-coal p-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:p-12"
          >
            <div className="pointer-events-none absolute inset-0" style={{ background: `radial-gradient(70% 70% at 25% 40%, rgba(${openChapter.glow},0.28), transparent 70%)` }} />
            <button type="button" onClick={() => setOpen(null)} className="absolute right-5 top-5 z-10 rounded-full p-2.5 text-ash transition-colors hover:text-bone" aria-label="Fermer">
              <X size={20} weight="light" />
            </button>
            <div className="relative mx-auto">
              <div className="pointer-events-none absolute -inset-[9%] rounded-full border border-gold/15" />
              <div className="animate-orbit pointer-events-none absolute -inset-[16%]" style={{ animationDuration: "26s" }}>
                <span className="absolute left-1/2 top-0 size-2.5 -translate-x-1/2 rotate-45" style={{ background: openChapter.ink, boxShadow: `0 0 18px 4px rgba(${openChapter.glow},0.7)` }} />
              </div>
              <Medallion p={open} size={120} glow={openChapter.glow} spin className="size-[200px] md:size-[280px]" />
            </div>
            <div className="relative">
              <p className="text-xs tracking-[0.3em] uppercase" style={{ color: openChapter.ink }}>{openChapter.title}</p>
              <h3 className="mt-3 font-display text-[clamp(28px,3.6vw,44px)] leading-tight tracking-[0.1em] text-bone uppercase">{open.name}</h3>
              {open.description && <p className="mt-5 text-base leading-relaxed text-bone/80">{open.description}</p>}
              {open.badges.length > 0 && (
                <div className="mt-5 flex flex-wrap gap-2">
                  {open.badges.map((b) => (
                    <span key={b} className="rounded-full border px-3 py-1 text-[11px] tracking-[0.12em] uppercase" style={{ borderColor: `rgba(${openChapter.glow},0.5)`, color: openChapter.ink }}>
                      {b}
                    </span>
                  ))}
                </div>
              )}
              <div className="mt-8 flex items-end gap-4 border-t border-line/60 pt-6">
                {memberPrice(open, member) !== null ? (
                  <>
                    <p className="font-display text-[34px] leading-none text-jade">{money(memberPrice(open, member))}</p>
                    <p className="pb-1 text-sm text-ash">
                      <span className="line-through">{money(open.price)}</span> · prix membre {member?.label}
                    </p>
                  </>
                ) : (
                  <p className="bg-[linear-gradient(180deg,#fff6dc,#c9a454)] bg-clip-text font-display text-[34px] leading-none text-transparent">{money(open.price)}</p>
                )}
              </div>
              <p className="mt-4 text-xs text-ash">À commander auprès de l&apos;équipe, au bar ou à votre table.</p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
