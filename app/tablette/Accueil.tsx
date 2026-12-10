"use client";

import { useState } from "react";
import type { PublicEvent } from "@/lib/tablette";
import type { Product } from "@/lib/types";
import { Empty } from "@/components/ui";
import { BookingModal, type CardPerks } from "./BookingModal";
import { PosterSection } from "./PosterHero";

/**
 * Soirées à venir, dans l'ordre chronologique, une affiche plein écran chacune, en quinconce.
 * Les soirées passées disparaissent d'elles-mêmes (filtrées côté serveur au lendemain matin).
 */
export function Accueil({ events, products, loggedIn, card }: { events: PublicEvent[]; products: Product[]; loggedIn: boolean; card: CardPerks }) {
  const [bookDay, setBookDay] = useState<string | null>(null);
  const sorted = [...events].sort((a, b) => a.event_date.localeCompare(b.event_date) || (a.start_time ?? "").localeCompare(b.start_time ?? ""));

  return (
    <>
      {!sorted.length ? (
        <div className="py-16">
          <Empty title="Prochaines soirées">Le programme arrive très bientôt. Revenez vite.</Empty>
        </div>
      ) : (
        <div className="-mb-24">
          {sorted.map((e, i) => (
            <PosterSection key={e.id} e={e} index={i} onBook={setBookDay} />
          ))}
        </div>
      )}

      <BookingModal open={!!bookDay} onClose={() => setBookDay(null)} day={bookDay ?? undefined} products={products} loggedIn={loggedIn} card={card} />
    </>
  );
}
