"use client";

import { useState } from "react";
import { Clock, Sparkle } from "@phosphor-icons/react";
import type { PublicEvent } from "@/lib/tablette";
import type { Product } from "@/lib/types";
import { fromInputDate } from "@/lib/format";
import { Button, Empty, cx } from "@/components/ui";
import { BookingModal, type CardPerks } from "./BookingModal";
import { PosterHero } from "./PosterHero";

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
        <PosterHero events={events.slice(0, 6)} onBook={setBookDay} />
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
