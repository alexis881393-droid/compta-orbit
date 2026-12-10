"use client";

import { useEffect, useState } from "react";
import { Clock, Sparkle } from "@phosphor-icons/react";
import type { PublicEvent } from "@/lib/tablette";
import { EVENT_KIND } from "@/lib/tablette-rules";
import { fromInputDate } from "@/lib/format";
import { Button, cx } from "@/components/ui";

const SLIDE_MS = 9000;
const fmt = (day: string, o: Intl.DateTimeFormatOptions) => fromInputDate(day).toLocaleDateString("fr-FR", o);

/** Affiche plein écran : le flyer couvre tout l'écran, les infos arrivent par-dessus. Plusieurs soirées défilent seules. */
export function PosterHero({ events, onBook }: { events: PublicEvent[]; onBook: (day: string) => void }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const e = events[i % events.length];

  useEffect(() => {
    if (events.length < 2 || paused) return;
    const t = setTimeout(() => setI((n) => (n + 1) % events.length), SLIDE_MS);
    return () => clearTimeout(t);
  }, [i, events.length, paused]);

  const step = (n: number) => ({ animationDelay: `${350 + n * 160}ms` });

  return (
    <section
      className="relative left-1/2 -mt-8 mb-16 h-[calc(100dvh-65px)] min-h-[560px] w-screen -translate-x-1/2 overflow-hidden bg-ink md:-mt-12"
      onPointerDown={() => setPaused(true)}
    >
      {/* Flyer : version floue qui remplit tout l'écran + flyer entier et net sur toute la hauteur (jamais rogné) */}
      <div key={`img-${e.id}`} className="absolute inset-0">
        {e.image_url ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={e.image_url} alt="" aria-hidden className="absolute inset-0 size-full scale-125 object-cover opacity-70 blur-3xl saturate-150" />
            <div className="absolute inset-0 bg-ink/35" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={e.image_url}
              alt={`Flyer ${e.title}`}
              className="animate-poster absolute inset-0 size-full object-cover object-top md:inset-y-0 md:left-auto md:right-0 md:w-auto md:max-w-[72%] md:object-contain md:object-right md:[mask-image:linear-gradient(to_right,transparent,black_22%)]"
            />
          </>
        ) : (
          <div className="animate-poster absolute inset-0 grid place-items-center bg-[radial-gradient(circle_at_60%_35%,rgba(212,42,64,0.45),transparent_60%)]">
            <Sparkle size={120} weight="thin" className="text-gold/50" />
          </div>
        )}
      </div>

      {/* Voiles sombres pour que le texte reste lisible quel que soit le flyer */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink via-ink/60 via-30% to-transparent to-60% md:via-ink/30 md:to-45%" />
      <div className="pointer-events-none absolute inset-0 hidden bg-gradient-to-r from-ink/90 via-ink/60 via-35% to-transparent to-60% md:block" />

      {/* Infos */}
      <div key={`txt-${e.id}`} className="absolute inset-x-0 bottom-0 mx-auto max-w-[1400px] px-6 pb-14 md:px-12 md:pb-20">
        <div className="max-w-[min(820px,100%)]">
          <p className="animate-reveal text-legible inline-flex items-center gap-2 rounded-full border border-crimson/60 bg-ink/60 px-4 py-1.5 text-sm text-[#ff8a9a] backdrop-blur-sm" style={step(0)}>
            <span className="size-1.5 rotate-45 bg-crimson" />
            {i === 0 ? (e.kind === "autre" ? "Prochain événement" : "Prochaine soirée") : EVENT_KIND[e.kind]}
          </p>
          <p className="animate-reveal text-legible mt-6 font-display text-[clamp(15px,1.6vw,22px)] tracking-[0.22em] text-gold-bright capitalize" style={step(1)}>
            {fmt(e.event_date, { weekday: "long", day: "numeric", month: "long" })}
          </p>
          <h1
            className="animate-reveal text-legible mt-3 font-display text-[clamp(38px,6.2vw,104px)] leading-[1.02] tracking-[0.08em] text-bone uppercase"
            style={step(2)}
          >
            {e.title}
          </h1>
          {e.start_time && (
            <p className="animate-reveal text-legible mt-5 flex items-center gap-2 text-base text-bone/90" style={step(3)}>
              <Clock size={18} weight="light" className="text-gold" /> Ouverture à {e.start_time}
            </p>
          )}
          {e.description && (
            <p className="animate-reveal text-legible mt-5 line-clamp-4 max-w-[56ch] whitespace-pre-line text-[clamp(15px,1.25vw,19px)] leading-relaxed text-bone" style={step(4)}>
              {e.description}
            </p>
          )}
          {e.kind === "club" && (
            <div className="animate-reveal mt-9" style={step(5)}>
              <Button onClick={() => onBook(e.event_date)} className="px-8 py-4 text-base shadow-[0_18px_50px_-12px_rgba(217,192,127,0.55)]">
                Réserver un espace VIP ou une salle
              </Button>
            </div>
          )}
        </div>

        {/* Défilement des soirées */}
        {events.length > 1 && (
          <div className="mt-12 flex items-center gap-2">
            {events.map((x, k) => (
              <button
                key={x.id}
                type="button"
                aria-label={`Voir ${x.title}`}
                onClick={() => {
                  setPaused(true);
                  setI(k);
                }}
                className={cx("relative h-1 overflow-hidden rounded-full bg-bone/25 transition-all duration-500 ease-orbit", k === i ? "w-14" : "w-6 hover:bg-bone/45")}
              >
                {k === i && (
                  <span
                    key={`p-${i}-${paused}`}
                    className="absolute inset-0 origin-left bg-gold"
                    style={paused ? undefined : { animation: `progress ${SLIDE_MS}ms linear both` }}
                  />
                )}
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
