"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Minus, Plus, Trash, CheckCircle } from "@phosphor-icons/react";
import { createSale, myStats } from "./actions";
import { CATEGORIES } from "@/lib/catalog";
import { money, startOfDay } from "@/lib/format";
import type { Category, Me, MemberCard, MemberTier, Partner, Product } from "@/lib/types";
import { Button, Field, Panel, cx, useToast } from "@/components/ui";
import { ProductMedia } from "@/components/product/ProductMedia";
import { SearchSelect } from "@/components/SearchSelect";
import { can } from "@/lib/permissions";

type Line = { product: Product; qty: number; customPrice: number | null };

const TIER_TONE: Record<string, string> = {
  silver: "border-[#c9ccd1]/40 text-[#d7dade]",
  gold: "border-gold/50 text-gold",
  black: "border-crimson/50 text-crimson",
};

const unitSuffix = (p: Product) => (p.pricing === "minute" ? " / min" : "");

export function CaisseClient({
  me,
  products,
  cards,
  tiers,
  partners,
}: {
  me: Me;
  products: Product[];
  cards: MemberCard[];
  tiers: MemberTier[];
  partners: Partner[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [cat, setCat] = useState<Category | "all">("all");
  const [lines, setLines] = useState<Line[]>([]);
  const [memberId, setMemberId] = useState("");
  const [partnerId, setPartnerId] = useState("");
  const canMember = can(me, "caisse_membre");
  const canPartner = can(me, "caisse_partenaire");
  const [pending, setPending] = useState(false);
  const [day, setDay] = useState({ count: 0, total: 0, weekRevenue: 0, weekSalary: 0 });

  const loadDay = async () => {
    const r = await myStats(startOfDay(new Date()).toISOString());
    if (r.ok) setDay(r.data);
  };
  useEffect(() => {
    loadDay();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const member = cards.find((c) => c.id === memberId);
  const memberPct = member ? Number(tiers.find((t) => t.tier === member.tier)?.bar_discount_pct ?? 0) : 0;
  const partnerPct = Number(partners.find((p) => p.id === partnerId)?.discount_pct ?? 0);

  const visibleCats = useMemo(() => CATEGORIES.filter((c) => products.some((p) => p.category === c.key)), [products]);
  const filtered = useMemo(() => {
    const order = (c: string) => CATEGORIES.findIndex((x) => x.key === c);
    return products
      .filter((p) => cat === "all" || p.category === cat)
      .sort((a, b) => order(a.category) - order(b.category) || a.sort - b.sort || a.name.localeCompare(b.name));
  }, [products, cat]);

  // Produits regroupés par type, dans l'ordre de la carte
  const groups = useMemo(
    () => visibleCats.map((c) => ({ ...c, items: filtered.filter((p) => p.category === c.key) })).filter((g) => g.items.length),
    [visibleCats, filtered],
  );

  const qtyInCart = (id: string) => lines.find((l) => l.product.id === id)?.qty ?? 0;

  function add(p: Product) {
    setLines((ls) => {
      const i = ls.findIndex((l) => l.product.id === p.id);
      if (i >= 0) {
        if (p.pricing === "devis") return ls;
        const step = p.pricing === "minute" ? 5 : 1;
        return ls.map((l, j) => (j === i ? { ...l, qty: l.qty + step } : l));
      }
      return [...ls, { product: p, qty: p.pricing === "minute" ? Math.max(15, p.min_qty) : 1, customPrice: null }];
    });
  }
  const setQty = (id: string, qty: number) =>
    setLines((ls) => ls.map((l) => (l.product.id === id ? { ...l, qty: Math.max(0, qty) } : l)).filter((l) => l.qty > 0));
  const setPrice = (id: string, v: number | null) =>
    setLines((ls) => ls.map((l) => (l.product.id === id ? { ...l, customPrice: v } : l)));

  const computed = lines.map((l) => {
    const unit = l.product.pricing === "devis" ? (l.customPrice ?? 0) : Number(l.product.price);
    const qty = l.product.pricing === "devis" ? 1 : l.qty;
    const pct = Math.max(l.product.is_bar ? memberPct : 0, partnerPct);
    const gross = unit * qty;
    return { ...l, unit, gross, pct, net: Math.round(gross * (1 - pct / 100) * 100) / 100 };
  });
  const subtotal = computed.reduce((s, l) => s + l.gross, 0);
  const total = computed.reduce((s, l) => s + l.net, 0);
  const invalid = computed.find(
    (l) =>
      (l.product.pricing === "devis" && !(l.customPrice && l.customPrice > 0)) ||
      (l.product.pricing !== "devis" && l.qty < l.product.min_qty),
  );

  function reset() {
    setLines([]);
    setMemberId("");
    setPartnerId("");
  }

  async function checkout() {
    if (!lines.length || invalid) return;
    setPending(true);
    const r = await createSale({
      items: lines.map((l) => ({ product_id: l.product.id, qty: l.qty, custom_price: l.customPrice })),
      payment: "especes",
      memberId: memberId || null,
      partnerId: partnerId || null,
      customer: null,
      note: null,
    });
    setPending(false);
    if (!r.ok) return toast(r.error, "err");
    toast(`Vente encaissée · ${money(total)}`);
    reset();
    loadDay();
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-5 xl:h-[calc(100dvh-6rem)]">
      {/* En-tête compact : tout tient sur un écran */}
      <header className="animate-rise flex flex-wrap items-center gap-x-6 gap-y-3">
        <h1 className="font-display text-[24px] leading-none tracking-[0.22em] text-gilded uppercase">Caisse</h1>
        <div className="flex items-center gap-4 rounded-full border border-line bg-coal/70 px-4 py-2 text-xs">
          <span className="text-ash">
            {me.full_name} · ventes du jour <span className="ml-1 text-bone">{day.count}</span>
          </span>
          <span className="h-3.5 w-px bg-line" />
          <span className="font-display text-[12px] tracking-wider text-gilded">{money(day.total)}</span>
        </div>
        <div className="flex items-center gap-4 rounded-full border border-gold/25 bg-coal/70 px-4 py-2 text-xs sm:ml-auto">
          <span className="text-ash">
            Mon chiffre <span className="ml-1 font-display text-[12px] tracking-wider text-bone">{money(day.weekRevenue)}</span>
          </span>
          <span className="h-3.5 w-px bg-line" />
          <span className="text-ash">
            Mon salaire <span className="ml-1 font-display text-[12px] tracking-wider text-gilded">{money(day.weekSalary)}</span>
          </span>
        </div>
        <div className="flex w-full flex-wrap gap-1.5">
          {[{ key: "all" as const, label: "Toute la carte" }, ...visibleCats].map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => setCat(c.key)}
              className={cx(
                "rounded-full border px-3 py-1 text-xs transition-all duration-500 ease-orbit",
                cat === c.key ? "border-gold bg-gold text-ink" : "border-line text-ash hover:border-gold/40 hover:text-bone",
              )}
            >
              {c.label}
            </button>
          ))}
        </div>
      </header>

      <div className="grid gap-5 xl:min-h-0 xl:flex-1 xl:grid-cols-[minmax(0,1fr)_340px] 2xl:grid-cols-[minmax(0,1fr)_380px]">
        {/* Produits */}
        <section className="xl:min-h-0 xl:overflow-y-auto xl:pr-1">
          <div className="flex flex-wrap gap-x-5 gap-y-4 min-[1800px]:gap-x-7 min-[1800px]:gap-y-6">
            {groups.map((g) => (
              <div key={g.key} className="shrink-0">
                <h2 className="mb-2 flex items-center gap-2 font-display text-[9px] tracking-[0.3em] text-gold uppercase min-[1800px]:mb-3 min-[1800px]:text-[11px]">
                  <span className="size-[5px] rotate-45 bg-crimson" />
                  {g.label}
                </h2>
                <div className="flex gap-1.5 min-[1800px]:gap-3">
                  {g.items.map((p) => {
                    const inCart = qtyInCart(p.id);
                    return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => add(p)}
                      title={p.description ?? undefined}
                      className={cx(
                        "group relative flex w-[92px] shrink-0 flex-col items-center rounded-2xl border px-1 pb-2.5 pt-2.5 text-center min-[1800px]:w-[150px] min-[1800px]:px-2 min-[1800px]:pb-4 min-[1800px]:pt-3.5 transition-all duration-500 ease-orbit active:scale-[0.97]",
                        inCart ? "border-gold/60 bg-gold/[0.07]" : "border-line/70 bg-coal/60 hover:border-gold/30 hover:bg-onyx",
                      )}
                    >
                      {inCart > 0 && (
                        <span className="absolute right-2 top-2 z-[1] grid min-w-5 place-items-center rounded-full bg-crimson px-1.5 py-0.5 text-[10px] text-bone">
                          {p.pricing === "minute" ? `${inCart}′` : inCart}
                        </span>
                      )}
                      <ProductMedia product={p} sizeClass="size-12 min-[1800px]:size-[88px]" className="transition-transform duration-700 ease-orbit group-hover:scale-[1.05]" />
                      <p className="mt-2 font-display text-[9px] leading-snug tracking-[0.08em] text-gold-bright uppercase min-[1800px]:mt-3 min-[1800px]:text-[11px]">{p.name}</p>
                      <p className="mt-1 font-display text-[12px] tracking-wide text-crimson min-[1800px]:text-[15px]">
                        {p.pricing === "devis" ? "Sur devis" : `${money(p.price)}${unitSuffix(p)}`}
                      </p>
                      {p.badges.length > 0 && (
                        <div className="mt-1 flex flex-wrap justify-center gap-x-1.5 gap-y-0.5">
                          {p.badges.map((b) => (
                            <span key={b} className={cx("text-[8px] leading-tight tracking-[0.12em] uppercase min-[1800px]:text-[9px]", b === "Sans alcool" ? "text-jade" : "text-[#ff7d8e]")}>
                              {b}
                            </span>
                          ))}
                        </div>
                      )}
                    </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          {!filtered.length && <p className="text-sm text-ash">Aucun produit dans cette catégorie.</p>}
        </section>

        {/* Ticket */}
        <aside id="ticket" className="xl:min-h-0">
          <Panel className="xl:h-full" coreClassName="!p-0 flex flex-col">
            <div className="border-b border-line/70 px-5 pb-3 pt-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm tracking-[0.3em] text-gilded">TICKET</h2>
                {lines.length > 0 && (
                  <button type="button" onClick={reset} className="text-xs text-ash transition-colors hover:text-crimson">
                    Vider
                  </button>
                )}
              </div>
            </div>

            <div className="max-h-[38dvh] overflow-y-auto px-5 py-1 xl:max-h-none xl:min-h-0 xl:flex-1">
              {!computed.length && <p className="py-10 text-center text-sm text-ash">Le ticket est vide.</p>}
              {computed.map((l) => (
                <div key={l.product.id} className="border-b border-dashed border-line py-3.5 last:border-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm text-bone">{l.product.name}</p>
                      <p className="text-xs text-ash">
                        {l.product.pricing === "devis" ? "Montant du devis" : `${money(l.product.price)}${unitSuffix(l.product)}`}
                        {l.pct > 0 && <span className="ml-2 text-jade">−{l.pct} %</span>}
                      </p>
                    </div>
                    <p className="shrink-0 font-display text-[13px] text-gold-bright">{money(l.net)}</p>
                  </div>
                  <div className="mt-2.5 flex items-center gap-2">
                    {l.product.pricing === "devis" ? (
                      <input
                        type="number"
                        min={1}
                        inputMode="numeric"
                        className="field !py-1.5"
                        placeholder="Montant N$"
                        value={l.customPrice ?? ""}
                        onChange={(e) => setPrice(l.product.id, e.target.value ? Number(e.target.value) : null)}
                      />
                    ) : l.product.pricing === "minute" ? (
                      <label className="flex items-center gap-2 text-xs text-ash">
                        <input
                          type="number"
                          min={l.product.min_qty}
                          step={5}
                          className="field !w-24 !py-1.5"
                          value={l.qty}
                          onChange={(e) => setQty(l.product.id, Number(e.target.value) || 1)}
                        />
                        minutes {l.qty < l.product.min_qty && <span className="text-crimson">(min. {l.product.min_qty})</span>}
                      </label>
                    ) : (
                      <div className="flex items-center rounded-full border border-line">
                        <button type="button" className="p-2 text-ash hover:text-bone" onClick={() => setQty(l.product.id, l.qty - 1)} aria-label="Retirer un">
                          <Minus size={12} />
                        </button>
                        <span className="min-w-6 text-center text-sm tabular-nums">{l.qty}</span>
                        <button type="button" className="p-2 text-ash hover:text-bone" onClick={() => setQty(l.product.id, l.qty + 1)} aria-label="Ajouter un">
                          <Plus size={12} />
                        </button>
                      </div>
                    )}
                    <button type="button" className="ml-auto p-2 text-ash transition-colors hover:text-crimson" onClick={() => setQty(l.product.id, 0)} aria-label={`Retirer ${l.product.name}`}>
                      <Trash size={15} weight="light" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {(canMember || canPartner) && (
            <div className="space-y-3 border-t border-line/70 px-5 py-4">
              <div className={cx("grid gap-3", canMember && canPartner ? "grid-cols-2" : "grid-cols-1")}>
                {canMember && (
                <Field label="Carte membre">
                  <SearchSelect
                    ariaLabel="Carte membre"
                    value={memberId}
                    onChange={setMemberId}
                    emptyLabel="Aucune"
                    placeholder="Nom, n° de carte, téléphone…"
                    options={cards.map((c) => ({
                      value: c.id,
                      label: c.holder_name,
                      keywords: `${c.number} ${c.phone ?? ""} ${c.tier}`,
                      meta: (
                        <span className={cx("shrink-0 rounded-full border px-2 py-0.5 font-display text-[8px] tracking-[0.2em] uppercase", TIER_TONE[c.tier])}>
                          {c.tier}
                        </span>
                      ),
                    }))}
                  />
                </Field>
                )}
                {canPartner && (
                <Field label="Partenaire">
                  <SearchSelect
                    ariaLabel="Partenaire"
                    value={partnerId}
                    onChange={setPartnerId}
                    emptyLabel="Aucun"
                    placeholder="Nom du partenaire…"
                    options={partners.map((p) => ({
                      value: p.id,
                      label: p.name,
                      keywords: `${p.kind} ${p.contact_name ?? ""}`,
                      meta:
                        Number(p.discount_pct) > 0 ? (
                          <span className="shrink-0 text-xs tabular-nums text-jade">−{Number(p.discount_pct)} %</span>
                        ) : undefined,
                    }))}
                  />
                </Field>
                )}
              </div>
              {member && <p className="-mt-1 text-xs text-jade">Remise {member.tier} : −{memberPct} % sur les boissons.</p>}
            </div>
            )}

            <div className="rounded-b-[calc(1.4rem-5px)] border-t border-gold/20 bg-gradient-to-b from-gold/[0.05] to-transparent px-5 pb-5 pt-4">
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between text-ash">
                  <span>Sous-total</span>
                  <span className="tabular-nums">{money(subtotal)}</span>
                </div>
                {subtotal - total > 0 && (
                  <div className="flex justify-between text-jade">
                    <span>Remises</span>
                    <span className="tabular-nums">−{money(subtotal - total)}</span>
                  </div>
                )}
              </div>
              <div className="mt-3 flex items-end justify-between">
                <span className="text-[11px] tracking-[0.3em] text-ash">TOTAL</span>
                <span className="font-display text-2xl tracking-wide text-gilded">{money(total)}</span>
              </div>
              {invalid && (
                <p className="mt-3 text-xs text-crimson">
                  {invalid.product.pricing === "devis"
                    ? `${invalid.product.name} : indiquez le montant du devis.`
                    : `${invalid.product.name} : minimum ${invalid.product.min_qty}.`}
                </p>
              )}
              <Button className="mt-4 w-full !py-3" disabled={!lines.length || !!invalid || pending} onClick={checkout} icon={<CheckCircle size={16} />}>
                {pending ? "Encaissement…" : `Encaisser ${lines.length ? money(total) : ""}`}
              </Button>
            </div>
          </Panel>
        </aside>
      </div>

      {/* Raccourci mobile vers le ticket */}
      {lines.length > 0 && (
        <a
          href="#ticket"
          className="fixed bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-4 rounded-full border border-gold/40 bg-coal/95 px-5 py-3 text-sm shadow-[0_20px_50px_-15px_rgba(0,0,0,0.9)] xl:hidden"
        >
          <span className="text-ash">{lines.length} article{lines.length > 1 ? "s" : ""}</span>
          <span className="font-display tracking-wider text-gilded">{money(total)}</span>
        </a>
      )}
    </div>
  );
}
