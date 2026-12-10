"use client";

import { useEffect, useRef, useState } from "react";
import { Clock, Sparkle } from "@phosphor-icons/react";
import type { PublicEvent } from "@/lib/tablette";
import { EVENT_KIND } from "@/lib/tablette-rules";
import { fromInputDate } from "@/lib/format";
import { Button, cx } from "@/components/ui";

const fmt = (day: string, o: Intl.DateTimeFormatOptions) => fromInputDate(day).toLocaleDateString("fr-FR", o);

/**
 * Affiche plein écran d'une soirée. Le flyer reste entier et net, sa version floue remplit l'écran.
 * Index impair : flyer à gauche et texte à droite (quinconce). Les infos arrivent quand l'affiche entre à l'écran.
 */
export function PosterSection({ e, index, onBook }: { e: PublicEvent; index: number; onBook: (day: string) => void }) {
  const flip = index % 2 === 1;
  const ref = useRef<HTMLElement>(null);
  const [shown, setShown] = useState(index === 0);

  useEffect(() => {
    if (shown || !ref.current) return;
    const io = new IntersectionObserver(([entry]) => entry.isIntersecting && setShown(true), { threshold: 0.35 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [shown]);

  const rv = shown ? "animate-reveal" : "opacity-0";
  const delay = (n: number) => (shown ? { animationDelay: `${300 + n * 160}ms` } : undefined);

  return (
    <section
      ref={ref}
      className={cx("relative left-1/2 h-[calc(100dvh-65px)] min-h-[560px] w-screen -translate-x-1/2 overflow-hidden bg-ink", index === 0 && "-mt-8 md:-mt-12")}
    >
      {/* Flyer : version floue plein écran + flyer entier et net sur toute la hauteur */}
      <div className="absolute inset-0">
        {e.image_url ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={e.image_url} alt="" aria-hidden loading={index > 0 ? "lazy" : undefined} className="absolute inset-0 size-full scale-125 object-cover opacity-70 blur-3xl saturate-150" />
            <div className="absolute inset-0 bg-ink/35" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={e.image_url}
              alt={`Flyer ${e.title}`}
              loading={index > 0 ? "lazy" : undefined}
              className={cx(
                "absolute inset-0 size-full object-cover object-top md:inset-y-0 md:w-auto md:max-w-[72%] md:object-contain",
                flip
                  ? "md:left-0 md:right-auto md:object-left md:[mask-image:linear-gradient(to_left,transparent,black_22%)]"
                  : "md:left-auto md:right-0 md:object-right md:[mask-image:linear-gradient(to_right,transparent,black_22%)]",
                shown ? "animate-poster" : "opacity-0",
              )}
            />
          </>
        ) : (
          <div className={cx("absolute inset-0 grid place-items-center bg-[radial-gradient(circle_at_50%_35%,rgba(212,42,64,0.45),transparent_60%)]", shown && "animate-poster")}>
            <Sparkle size={120} weight="thin" className="text-gold/50" />
          </div>
        )}
      </div>

      {/* Voiles sombres côté texte pour la lisibilité */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink via-ink/60 via-30% to-transparent to-60% md:via-ink/30 md:to-45%" />
      <div className={cx("pointer-events-none absolute inset-0 hidden from-ink/90 via-ink/60 via-35% to-transparent to-60% md:block", flip ? "bg-gradient-to-l" : "bg-gradient-to-r")} />
      {index > 0 && <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-ink to-transparent" />}

      {/* Infos */}
      <div className="absolute inset-x-0 bottom-0 mx-auto max-w-[1400px] px-6 pb-14 md:px-12 md:pb-20">
        <div className={cx("max-w-[min(820px,100%)]", flip && "md:ml-auto md:max-w-[52%]")}>
          <p className={cx(rv, "text-legible inline-flex items-center gap-2 rounded-full border border-crimson/60 bg-ink/60 px-4 py-1.5 text-sm text-[#ff8a9a] backdrop-blur-sm")} style={delay(0)}>
            <span className="size-1.5 rotate-45 bg-crimson" />
            {index === 0 ? (e.kind === "autre" ? "Prochain événement" : "Prochaine soirée") : EVENT_KIND[e.kind]}
          </p>
          <p className={cx(rv, "text-legible mt-6 font-display text-[clamp(15px,1.6vw,22px)] tracking-[0.22em] text-gold-bright capitalize")} style={delay(1)}>
            {fmt(e.event_date, { weekday: "long", day: "numeric", month: "long" })}
          </p>
          <h2 className={cx(rv, "text-legible mt-3 font-display text-[clamp(38px,6.2vw,104px)] leading-[1.02] tracking-[0.08em] text-bone uppercase")} style={delay(2)}>
            {e.title}
          </h2>
          {e.start_time && (
            <p className={cx(rv, "text-legible mt-5 flex items-center gap-2 text-base text-bone/90")} style={delay(3)}>
              <Clock size={18} weight="light" className="text-gold" /> Ouverture à {e.start_time}
            </p>
          )}
          {e.description && (
            <p className={cx(rv, "text-legible mt-5 line-clamp-4 max-w-[56ch] whitespace-pre-line text-[clamp(15px,1.25vw,19px)] leading-relaxed text-bone")} style={delay(4)}>
              {e.description}
            </p>
          )}
          {e.kind === "club" && (
            <div className={cx(rv, "mt-9")} style={delay(5)}>
              <Button onClick={() => onBook(e.event_date)} className="px-8 py-4 text-base shadow-[0_18px_50px_-12px_rgba(217,192,127,0.55)]">
                Réserver un espace VIP ou une salle
              </Button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
