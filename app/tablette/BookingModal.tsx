"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CheckCircle, Clock, Warning } from "@phosphor-icons/react";
import { book, dayInfo, type DayInfo } from "./actions";
import { categoryLabel } from "@/lib/catalog";
import { EVENT_KIND, productAllowed } from "@/lib/tablette-rules";
import { fromInputDate, money, toInputDate } from "@/lib/format";
import type { Product } from "@/lib/types";
import { Button, Field, Modal, cx, useToast } from "@/components/ui";
import { ProductMedia } from "@/components/product/ProductMedia";
import { MiniCalendar } from "./MiniCalendar";

/** Avantages restants de la carte du client connecté (product_id -> quantité). */
export type CardPerks = { tierLabel: string; remaining: Record<string, number> } | null;

const VIP_NIGHT_MIN = 300;
const PRIVATE_DAY_MIN = 360;
const DURATIONS = [15, 30, 45, 60, 90, 120, 180, 240];

const dayLong = (day: string) => fromInputDate(day).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
const overlaps = (a: number, am: number, b: number, bm: number) => a < b + bm * 60000 && b < a + am * 60000;

export function BookingModal({
  open,
  onClose,
  day: fixedDay,
  presetProductId,
  products,
  loggedIn,
  card,
}: {
  open: boolean;
  onClose: () => void;
  /** Jour imposé (soirée, calendrier). Sans jour, le client le choisit. */
  day?: string;
  presetProductId?: string;
  products: Product[];
  loggedIn: boolean;
  card: CardPerks;
}) {
  const toast = useToast();
  const [day, setDay] = useState(fixedDay ?? toInputDate(new Date()));
  const [info, setInfo] = useState<DayInfo | null>(null);
  const [productId, setProductId] = useState(presetProductId ?? "");
  const [time, setTime] = useState("22:00");
  const [duration, setDuration] = useState(60);
  const [guests, setGuests] = useState(2);
  const [note, setNote] = useState("");
  const [useIncluded, setUseIncluded] = useState(true);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  // Remise à zéro à chaque ouverture
  useEffect(() => {
    if (!open) return;
    setDay(fixedDay ?? toInputDate(new Date()));
    setProductId(presetProductId ?? "");
    setNote("");
    setGuests(2);
    setDone(false);
    setUseIncluded(true);
  }, [open, fixedDay, presetProductId]);

  useEffect(() => {
    if (!open || !day) return;
    let live = true;
    setInfo(null);
    dayInfo(day).then((r) => {
      if (!live) return;
      if (!r.ok) return toast(r.error, "err");
      setInfo(r.data);
      const club = r.data.events.find((e) => e.kind === "club");
      setTime(club?.start_time ?? "22:00");
    });
    return () => {
      live = false;
    };
  }, [open, day, toast]);

  const product = products.find((p) => p.id === productId);
  const club = info?.events.find((e) => e.kind === "club");
  const minutes = product?.category === "vip" ? VIP_NIGHT_MIN : product?.category === "privatisation" ? PRIVATE_DAY_MIN : duration;
  const startTs = new Date(`${day}T${product?.category === "vip" ? (club?.start_time ?? "23:00") : time}`).getTime();

  const isTaken = (p: Product, at = startTs, m = minutes) =>
    !!info?.taken.some((t) => t.product_id === p.id && overlaps(at, m, new Date(t.starts_at).getTime(), t.duration_min));

  const groups = useMemo(() => {
    if (!info) return [];
    return (["vip", "salle", "privatisation"] as const)
      .filter((c) => info.allowed[c])
      .map((c) => ({ key: c, list: products.filter((p) => p.category === c && productAllowed(p, info.allowed)) }))
      .filter((g) => g.list.length);
  }, [info, products]);


  useEffect(() => {
    if (product?.pricing === "minute") setDuration((d) => Math.max(d, product.min_qty, 15));
  }, [product]);

  const left = product ? (card?.remaining[product.id] ?? 0) : 0;
  const applyIncluded = useIncluded && left > 0;
  const freeQty = !product || !applyIncluded ? 0 : product.pricing === "minute" ? Math.min(left, minutes) : 1;
  const price = !product
    ? 0
    : product.pricing === "devis"
      ? 0
      : product.pricing === "minute"
        ? Number(product.price) * (minutes - freeQty)
        : applyIncluded
          ? 0
          : Number(product.price);
  const conflict = product ? isTaken(product) : false;
  // Le produit choisi n'est pas proposé ce jour-là (ex. espace VIP hors soirée) : on garde le choix et on prévient
  const notToday = !!product && !!info && !productAllowed(product, info.allowed);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!product) return;
    setBusy(true);
    const t = product.category === "vip" ? (club?.start_time ?? "23:00") : time;
    const r = await book({
      product_id: product.id,
      day,
      time: t,
      starts_at: new Date(`${day}T${t}`).toISOString(),
      duration_min: minutes,
      guests,
      note,
      useIncluded: applyIncluded,
    });
    setBusy(false);
    if (!r.ok) return toast(r.error, "err");
    setDone(true);
  }

  return (
    <Modal open={open} onClose={onClose} title={done ? "Demande envoyée" : "Réserver"} wide>
      {done ? (
        <div className="space-y-6 text-center">
          <CheckCircle size={56} weight="thin" className="mx-auto text-jade" />
          <p className="text-bone">
            Votre demande pour <span className="text-gold-bright">{product?.name}</span> le {dayLong(day)} est bien arrivée chez L&apos;Orbit.
          </p>
          <p className="text-sm text-ash">L&apos;équipe va l&apos;accepter très vite. Suivez son statut dans votre compte.</p>
          <div className="flex justify-center gap-3">
            <Button variant="ghost" onClick={onClose}>Fermer</Button>
            <Link href="/tablette/compte" className="inline-flex items-center rounded-full bg-gold px-5 py-2.5 text-sm font-medium text-ink">
              Voir mes réservations
            </Link>
          </div>
        </div>
      ) : !loggedIn ? (
        <div className="space-y-6 text-center">
          <p className="text-bone">Pour réserver, connectez-vous ou créez votre compte L&apos;Orbit.</p>
          <p className="text-sm text-ash">Il suffit de votre prénom et nom, de votre numéro et d&apos;un mot de passe.</p>
          <Link href="/tablette/compte" className="inline-flex items-center rounded-full bg-gold px-6 py-3 text-sm font-medium text-ink">
            Se connecter ou créer un compte
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-6">
          {fixedDay ? (
            <p className="font-display text-[13px] tracking-[0.18em] text-gold-bright capitalize">{dayLong(day)}</p>
          ) : (
            <div>
              <span className="label">Choisissez le jour</span>
              <MiniCalendar value={day} onChange={setDay} clubOnly={products.find((p) => p.id === presetProductId)?.category === "vip"} />
              <p className="mt-3 font-display text-[13px] tracking-[0.18em] text-gold-bright capitalize">{dayLong(day)}</p>
            </div>
          )}

          {info?.events.length ? (
            <div className="space-y-1 rounded-2xl border border-gold/25 bg-gold/[0.05] px-4 py-3">
              {info.events.map((ev) => (
                <p key={ev.id} className="text-sm text-bone">
                  {ev.title}
                  <span className="ml-2 text-xs text-ash">
                    {EVENT_KIND[ev.kind]}
                    {ev.start_time ? ` · ${ev.start_time}` : ""}
                  </span>
                </p>
              ))}
            </div>
          ) : null}

          {!info ? (
            <p className="text-sm text-ash">Chargement des disponibilités…</p>
          ) : (
            <div className="space-y-4">
              {!info.allowed.vip && <p className="text-xs text-ash">Les espaces VIP s&apos;ouvrent uniquement les soirs de soirée boîte de nuit.</p>}
              {groups.map((g) => (
                <div key={g.key}>
                  <p className="mb-2 text-[11px] text-gold/70">{g.key === "privatisation" ? "Privatisation · sur devis" : categoryLabel(g.key)}</p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {g.list.map((s) => {
                      const full = s.category !== "salle" && isTaken(s, s.category === "vip" ? new Date(`${day}T${club?.start_time ?? "23:00"}`).getTime() : startTs, s.category === "vip" ? VIP_NIGHT_MIN : PRIVATE_DAY_MIN);
                      const perk = card?.remaining[s.id] ?? 0;
                      return (
                        <button
                          type="button"
                          key={s.id}
                          disabled={full}
                          onClick={() => setProductId(s.id)}
                          className={cx(
                            "flex items-center gap-3 rounded-2xl border p-3 text-left transition-all duration-500 ease-orbit disabled:opacity-40",
                            productId === s.id ? "border-gold bg-gold/10" : "border-line hover:border-gold/40",
                          )}
                        >
                          <ProductMedia product={s} size={44} />
                          <span className="min-w-0">
                            <span className="block truncate text-sm text-bone">{s.name}</span>
                            <span className="block text-xs text-crimson">
                              {full ? "Déjà réservé" : s.pricing === "devis" ? "Sur devis" : `${money(s.price)}${s.pricing === "minute" ? " / min" : ""}`}
                            </span>
                            {perk > 0 && !full && <span className="block text-[11px] text-jade">Compris dans votre carte</span>}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {product && (
            <div className="grid gap-4 sm:grid-cols-2">
              {product.category === "vip" ? (
                <p className="flex items-center gap-2 text-sm text-ash sm:col-span-2">
                  <Clock size={16} weight="light" /> Toute la soirée, à partir de {club?.start_time ?? "23:00"}.
                </p>
              ) : (
                <Field label={product.category === "privatisation" ? "Heure de début souhaitée" : "Heure"}>
                  <input type="time" className="field" required value={time} onChange={(e) => setTime(e.target.value)} />
                </Field>
              )}
              {product.pricing === "minute" && (
                <Field label="Durée">
                  <select className="field" value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
                    {DURATIONS.filter((d) => d >= product.min_qty).map((d) => (
                      <option key={d} value={d}>{d < 60 ? `${d} min` : `${Math.floor(d / 60)} h${d % 60 ? ` ${d % 60}` : ""}`}</option>
                    ))}
                  </select>
                </Field>
              )}
              <Field label="Personnes">
                <input type="number" min={1} max={60} className="field" required value={guests} onChange={(e) => setGuests(Number(e.target.value) || 1)} />
              </Field>
              <Field label={product.pricing === "devis" ? "Votre événement" : "Précisions"} className="sm:col-span-2">
                <input
                  className="field"
                  value={note}
                  maxLength={300}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={product.pricing === "devis" ? "Anniversaire, soirée d'entreprise, nombre d'invités…" : "Décor souhaité, anniversaire, bouteille…"}
                />
              </Field>
              {left > 0 && (
                <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-jade/40 bg-jade/10 px-4 py-3 text-sm text-bone sm:col-span-2">
                  <input type="checkbox" className="size-4 accent-[#5fb38a]" checked={useIncluded} onChange={(e) => setUseIncluded(e.target.checked)} />
                  Utiliser mon abonnement {card?.tierLabel}
                  <span className="ml-auto text-xs text-jade">
                    Reste {product.pricing === "minute" ? `${left} min` : left} ce mois-ci
                  </span>
                </label>
              )}
            </div>
          )}

          {notToday && (
            <p className="flex items-start gap-2 rounded-xl border border-gold/40 bg-gold/10 px-4 py-3 text-sm">
              <Warning size={18} className="mt-0.5 shrink-0 text-gold" />
              {product?.category === "vip"
                ? `${product?.name} se réserve uniquement un soir de soirée boîte de nuit : choisissez un jour marqué dans le calendrier.`
                : `${product?.name} n'est pas privatisable ce jour-là (soirée prévue) : choisissez un autre jour.`}
            </p>
          )}
          {conflict && (
            <p className="flex items-start gap-2 rounded-xl border border-crimson/40 bg-crimson/10 px-4 py-3 text-sm">
              <Warning size={18} className="mt-0.5 shrink-0 text-crimson" />
              {product?.name} est déjà réservé sur ce créneau : choisissez une autre heure.
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-5">
            <p className="font-display text-xl text-gilded">
              {!product ? "" : product.pricing === "devis" ? "Sur devis" : price === 0 ? "Offert" : money(price)}
            </p>
            <div className="flex gap-3">
              <Button type="button" variant="ghost" onClick={onClose}>Fermer</Button>
              <Button type="submit" disabled={busy || !product || conflict || notToday}>
                {busy ? "Envoi…" : product?.pricing === "devis" ? "Demander un devis" : "Envoyer la demande"}
              </Button>
            </div>
          </div>
        </form>
      )}
    </Modal>
  );
}
