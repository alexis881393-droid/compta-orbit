import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    // Garde les pages déjà visitées en cache navigateur 30 s : retour instantané.
    // Les données vivantes (ventes, réservations…) sont rechargées par chaque page à l'affichage.
    staleTimes: { dynamic: 30, static: 180 },
    // Upload des flyers (déjà recadrés et compressés côté navigateur)
    serverActions: { bodySizeLimit: "4mb" },
  },
};

export default nextConfig;
