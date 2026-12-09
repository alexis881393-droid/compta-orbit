import { Armchair, FilmSlate, Sparkle, DoorOpen, Champagne, Buildings, Waves } from "@phosphor-icons/react";
import type { Product } from "@/lib/types";
import { cx } from "@/components/ui";

const GLYPH: Record<string, React.ElementType> = {
  Carré: Armchair,
  "Balcon Cinéma": FilmSlate,
  "Balcon Pole Dance": Sparkle,
  "Salle à thème": DoorOpen,
  Rooftop: Waves,
  Club: Buildings,
};

/** Médaillon rond cerclé d'or, comme sur la carte. */
export function ProductMedia({
  product,
  size = 96,
  className,
  sizeClass,
}: {
  product: Pick<Product, "name" | "image_url" | "category">;
  size?: number;
  className?: string;
  /** Classes de taille responsives (ex. "size-14 2xl:size-20") à la place de `size`. */
  sizeClass?: string;
}) {
  const Glyph = GLYPH[product.name] ?? (product.category === "champagne" ? Champagne : Sparkle);
  return (
    <div
      className={cx("relative shrink-0 overflow-hidden rounded-full p-[2px]", sizeClass, className)}
      style={{ ...(sizeClass ? {} : { width: size, height: size }), background: "linear-gradient(160deg,#f2dfa6,#9b7a39 55%,#d9c07f)" }}
    >
      <div className="relative size-full overflow-hidden rounded-full bg-[radial-gradient(circle_at_50%_30%,#2a2219,#070605_70%)]">
        {product.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={product.image_url} alt="" className="size-full object-cover" loading="lazy" />
        ) : (
          <div className="grid size-full place-items-center text-gold">
            <Glyph size={Math.round(size * 0.36)} weight="thin" />
          </div>
        )}
        <div className="pointer-events-none absolute inset-[5px] rounded-full border border-dotted border-gold/25" />
      </div>
    </div>
  );
}
