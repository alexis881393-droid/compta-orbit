"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Recharge les données de la page en arrière-plan, sans recharger l'écran :
 * toutes les `every` ms, et dès que l'onglet redevient visible.
 * En pause pendant une saisie ou quand une fenêtre (modale) est ouverte,
 * pour ne jamais déranger l'utilisateur.
 */
export function AutoRefresh({ every = 15000 }: { every?: number }) {
  const router = useRouter();
  useEffect(() => {
    let last = Date.now();
    const busy = () => {
      const el = document.activeElement;
      const typing = !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || (el as HTMLElement).isContentEditable);
      return typing || !!document.querySelector('[aria-modal="true"]');
    };
    const tick = (force = false) => {
      if (document.hidden || busy()) return;
      if (!force && Date.now() - last < every - 500) return;
      last = Date.now();
      router.refresh();
    };
    const id = setInterval(() => tick(), every);
    const onShow = () => !document.hidden && tick(true);
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("focus", onShow);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onShow);
      window.removeEventListener("focus", onShow);
    };
  }, [router, every]);
  return null;
}
