"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCircle, Diamond, LockSimple } from "@phosphor-icons/react";
import { cancelCardRequest, requestCard } from "../actions";
import { BookingModal } from "../BookingModal";
import { MemberCardVisual } from "@/components/product/MemberCardVisual";
import { CARD_REQUEST_STATUS } from "@/lib/catalog";
import { dateFr, money, num } from "@/lib/format";
import type { CardRequest, Client, MemberCard, MemberTier, Product, TierKey } from "@/lib/types";
import { Badge, Button, Field, Modal, useToast } from "@/components/ui";

type Owned = { card: MemberCard; tier: MemberTier; remaining: Record<string, number> };

const qtyLabel = (p: Product | undefined, q: number) => (p?.pricing === "minute" ? (q >= 60 && q % 60 === 0 ? `${q / 60} h` : `${q} min`) : `${q}`);

export function CartesPublic({
  tiers,
  products,
  client,
  card,
  request,
}: {
  tiers: MemberTier[];
  products: Product[];
  client: Client | null;
  card: Owned | null;
  request: CardRequest | null;
}) {
  const router = useRouter();
  const toast = useToast();
  const [asking, setAsking] = useState<MemberTier | null>(null);
  const [score, setScore] = useState(0);
  const [busy, setBusy] = useState(false);
  const [book, setBook] = useState<{ productId?: string } | null>(null);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!asking) return;
    setBusy(true);
    const r = await requestCard({ tier: asking.tier, social_score: score });
    setBusy(false);
    if (!r.ok) return toast(r.error, "err");
    toast("Demande envoyée à L'Orbit");
    setAsking(null);
    router.refresh();
  }

  async function cancel() {
    if (!request) return;
    const r = await cancelCardRequest(request.id);
    if (!r.ok) return toast(r.error, "err");
    router.refresh();
  }

  // ------------------------------------------------------------
  // Carte active : affichage de la carte et de ses droits
  // ------------------------------------------------------------
  if (card) {
    const included = (card.tier.included ?? []).map((i) => ({ ...i, product: products.find((p) => p.id === i.product_id) })).filter((i) => i.product);
    return (
      <>
        <div className="animate-rise grid items-center gap-12 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
          <div className="relative mx-auto w-full max-w-[640px]">
            <div className="pointer-events-none absolute -inset-10 rounded-full bg-[radial-gradient(circle,rgba(217,192,127,0.22),transparent_65%)] blur-2xl" />
            <MemberCardVisual tier={card.card.tier as TierKey} label={card.tier.label} holder={card.card.holder_name} number={card.card.number} className="relative -rotate-2" />
          </div>
          <div className="space-y-6">
            <div>
              <p className="text-sm text-jade">Carte active</p>
              <h1 className="mt-2 font-display text-[30px] tracking-[0.2em] text-gilded uppercase md:text-[40px]">{card.tier.label}</h1>
              <p className="mt-3 text-sm text-ash">
                {card.card.holder_name} · n° {card.card.number} · valable jusqu&apos;au {dateFr(card.card.expires_at)}
              </p>
            </div>
            <div>
              <p className="mb-3 text-[11px] tracking-[0.24em] text-ash uppercase">Vos droits</p>
              <ul className="space-y-2.5">
                {card.tier.perks.map((p) => (
                  <li key={p} className="flex items-center gap-3 text-sm text-bone"><Diamond size={12} weight="fill" className="text-crimson" /> {p}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <section className="mt-16">
          <h2 className="rule-title mb-6">Compris ce mois-ci</h2>
          {!included.length ? (
            <p className="text-sm text-ash">Votre carte ne comprend pas de réservation offerte. Vous pouvez réserver normalement.</p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {included.map((i) => {
                const left = card.remaining[i.product_id] ?? 0;
                return (
                  <div key={i.product_id} className="frame flex items-center gap-5 bg-coal p-5">
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-[13px] tracking-[0.16em] text-bone uppercase">{i.product!.name}</p>
                      <p className="mt-1.5 text-sm text-ash">
                        Reste <span className={left > 0 ? "text-jade" : "text-crimson"}>{qtyLabel(i.product, left)}</span> sur {qtyLabel(i.product, i.qty)}
                      </p>
                    </div>
                    <Button variant={left > 0 ? "gold" : "ghost"} disabled={left <= 0} onClick={() => setBook({ productId: i.product_id })}>
                      Réserver
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
          <Button variant="outline" className="mt-6" onClick={() => setBook({})}>Faire une autre réservation</Button>
        </section>

        <BookingModal
          open={!!book}
          onClose={() => setBook(null)}
          presetProductId={book?.productId}
          products={products}
          loggedIn
          card={{ tierLabel: card.tier.label, remaining: card.remaining }}
        />
      </>
    );
  }

  // ------------------------------------------------------------
  // Pas de carte : les trois cartes et la demande d'abonnement
  // ------------------------------------------------------------
  const st = request ? CARD_REQUEST_STATUS[request.status] : null;
  const reqTier = request ? tiers.find((t) => t.tier === request.tier) : null;
  const open = request && (request.status === "demande" || request.status === "acceptee");

  return (
    <>
      <header className="animate-rise mb-10">
        <h1 className="font-display text-[26px] tracking-[0.22em] text-gilded uppercase md:text-[34px]">Rejoignez le cercle</h1>
        <p className="mt-3 max-w-[60ch] text-sm text-ash">Trois cartes, un mois d&apos;abonnement à la fois. Les cartes Silver et Gold se demandent ici, la Black s&apos;obtient sur invitation de la Direction.</p>
      </header>

      {request && st && (
        <div className="mb-10 flex flex-wrap items-center gap-4 rounded-2xl border border-gold/30 bg-gold/[0.05] px-5 py-4">
          <Badge tone={st.tone}>{st.label}</Badge>
          <p className="text-sm text-bone">
            Votre demande de carte {reqTier?.label ?? request.tier} du {dateFr(request.created_at)}.
            {request.status === "acceptee" && " Réglez votre premier mois à l'accueil : la carte sera activée aussitôt."}
            {request.status === "refusee" && " Vous pouvez faire une nouvelle demande."}
          </p>
          {request.status === "demande" && (
            <Button size="sm" variant="ghost" className="ml-auto" onClick={cancel}>Annuler la demande</Button>
          )}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {tiers.map((t) => {
          const black = t.tier === "black";
          return (
            <article key={t.tier} className="frame flex flex-col bg-coal p-6 md:p-7">
              <MemberCardVisual tier={t.tier} label={t.label} className="mb-7" />
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="font-display text-[17px] tracking-[0.22em] text-gilded uppercase">{t.label}</h2>
                <p className="font-display text-[15px] text-bone">
                  {money(t.price)}
                  <span className="ml-1 text-xs text-ash">/ mois</span>
                </p>
              </div>
              <p className="mt-2 text-xs text-ash">
                {t.min_score > 0 ? `${num(t.min_score)} SC minimum` : "Sans score minimum"}
                {t.places ? ` · ${t.places} places` : ""}
                {t.access ? ` · ${t.access}` : ""}
              </p>
              <ul className="mt-5 flex-1 space-y-2.5">
                {t.perks.map((p) => (
                  <li key={p} className="flex items-start gap-3 text-sm text-bone"><CheckCircle size={17} weight="light" className="mt-px shrink-0 text-gold" /> {p}</li>
                ))}
              </ul>
              <div className="mt-7">
                {black ? (
                  <p className="flex items-center gap-2 text-sm text-ash"><LockSimple size={16} weight="light" /> Sur invitation de la Direction</p>
                ) : !client ? (
                  <Link href="/tablette/compte" className="inline-flex w-full justify-center rounded-full border border-gold/40 px-5 py-3 text-sm text-gold">
                    Se connecter pour demander
                  </Link>
                ) : (
                  <Button
                    className="w-full py-3"
                    disabled={!!open}
                    onClick={() => {
                      setScore(t.min_score);
                      setAsking(t);
                    }}
                  >
                    Demander la carte {t.label}
                  </Button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      <Modal open={!!asking} onClose={() => setAsking(null)} title={`Carte ${asking?.label ?? ""}`}>
        {asking && client && (
          <form onSubmit={send} className="space-y-5">
            <p className="text-sm text-ash">
              Demande au nom de <span className="text-bone">{client.full_name}</span> ({client.phone}). Une fois acceptée, la carte est activée au règlement du premier mois : {money(asking.price)}.
            </p>
            <Field label="Votre score social (SC)" hint={asking.min_score > 0 ? `${num(asking.min_score)} SC minimum, vérifié par l'équipe` : undefined}>
              <input type="number" min={0} className="field" required value={score} onChange={(e) => setScore(Number(e.target.value) || 0)} />
            </Field>
            <div className="flex justify-end gap-3">
              <Button type="button" variant="ghost" onClick={() => setAsking(null)}>Fermer</Button>
              <Button type="submit" disabled={busy}>{busy ? "Envoi…" : "Envoyer la demande"}</Button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
