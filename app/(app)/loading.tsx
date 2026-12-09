/** Affiché instantanément au clic sur une page, pendant le rendu serveur. */
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Chargement" className="animate-pulse">
      <div className="mb-10">
        <div className="h-8 w-64 rounded-full bg-gold/10" />
        <div className="mt-4 h-3 w-96 max-w-full rounded-full bg-white/5" />
      </div>
      <div className="mb-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="bezel">
            <div className="bezel-core h-28" />
          </div>
        ))}
      </div>
      <div className="space-y-2">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-12 rounded-2xl bg-white/[0.03]" />
        ))}
      </div>
    </div>
  );
}
