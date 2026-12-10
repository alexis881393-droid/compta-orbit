"use client";

import { useState } from "react";
import { Clock, Sparkle } from "@phosphor-icons/react";
import type { PublicEvent } from "@/lib/tablette";
import type { Product } from "@/lib/types";
import { fromInputDate } from "@/lib/format";
import { Button, Empty, cx } from "@/components/ui";
import { BookingModal, type CardPerks } from "./BookingModal";

const fmt = (day: string, o: Intl.DateTimeFormatOptions) => fromInputDate(day).toLocaleDateString("fr-FR", o);

function Flyer({ e, className }: { e: PublicEvent; className?: string }) {
  return (
    <div className={cx("relative overflow-hidden bg-onyx", className)}>
      {e.image_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={e.image_url} alt={`Flyer ${e.title}`} className="absolute inset-0 size-full object-cover" />
      ) : (
        <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(circle_at_50%_35%,rgba(212,42,64,0.4),transparent_62%)]">
          <Sparkle size={56} weight="thin" className="text-gold/70" />
        </div>
      )}
    </div>
  );
}

export function Accueil({ events, products, loggedIn, card }: { events: PublicEvent[]; products: Product[]; loggedIn: boolean; card: CardPerks }) {
  const [bookDay, setBookDay] = useState<string | null>(null);
  const [first, ...rest] = events;

  return (
    <>
      {!first ? (
        <div className="py-16">
          <Empty title="Prochaines soirées">Le programme arrive très bientôt. Revenez vite.</Empty>
        </div>
      ) : (
        <article className="animate-rise frame mb-16 grid overflow-hidden bg-coal md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <Flyer e={first} className="aspect-[4/5] md:aspect-auto md:min-h-[560px]" />
          <div className="flex flex-col justify-center gap-6 p-7 md:p-12">
            <p className="text-sm text-crimson">{first.kind === "autre" ? "Prochain événement" : "Prochaine soirée"}</p>
            <div>
              <p className="font-display text-[15px] tracking-[0.2em] text-gold capitalize">{fmt(first.event_date, { weekday: "long", day: "numeric", month: "long" })}</p>
              <h1 className="mt-3 font-display text-[30px] leading-[1.15] tracking-[0.12em] text-gilded uppercase md:text-[46px]">{first.title}</h1>
            </div>
            {first.start_time && (
              <p className="flex items-center gap-2 text-sm text-ash">
                <Clock size={16} weight="light" /> Ouverture à {first.start_time}
              </p>
            )}
            {first.description && <p className="max-w-[58ch] whitespace-pre-line text-[15px] leading-relaxed text-bone/85">{first.description}</p>}
            {first.kind === "club" && (
              <div>
                <Button onClick={() => setBookDay(first.event_date)} className="px-7 py-3.5 text-base">
                  Réserver un espace VIP ou une salle
                </Button>
              </div>
            )}
          </div>
        </article>
      )}

      {rest.length > 0 && (
        <section>
          <h2 className="rule-title mb-8">À l&apos;affiche</h2>
          <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {rest.map((e) => (
              <article key={e.id} className="frame flex flex-col overflow-hidden bg-coal">
                <div className="relative">
                  <Flyer e={e} className="aspect-[4/5]" />
                  <div className="absolute left-4 top-4 rounded-2xl border border-gold/40 bg-ink/80 px-3 py-2 text-center backdrop-blur-md">
                    <p className="font-display text-[22px] leading-none text-gold-bright">{fmt(e.event_date, { day: "2-digit" })}</p>
                    <p className="mt-1 text-[10px] tracking-[0.2em] text-ash uppercase">{fmt(e.event_date, { month: "short" })}</p>
                  </div>
                </div>
                <div className="flex flex-1 flex-col gap-3 p-6">
                  <p className="text-xs text-ash capitalize">
                    {fmt(e.event_date, { weekday: "long" })}
                    {e.start_time ? ` · ${e.start_time}` : ""}
                  </p>
                  <h3 className="font-display text-[16px] leading-snug tracking-[0.14em] text-bone uppercase">{e.title}</h3>
                  {e.description && <p className="line-clamp-4 whitespace-pre-line text-sm leading-relaxed text-ash">{e.description}</p>}
                  {e.kind === "club" && (
                    <div className="mt-auto pt-3">
                      <Button variant="outline" onClick={() => setBookDay(e.event_date)}>Réserver</Button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      <BookingModal open={!!bookDay} onClose={() => setBookDay(null)} day={bookDay ?? undefined} products={products} loggedIn={loggedIn} card={card} />
    </>
  );
}
