"use client";

import { useEffect } from "react";
import { useStore } from "@/store/useStore";

/**
 * Hidrata el store desde PostgreSQL (Supabase) cuando las credenciales están
 * configuradas en el servidor. En modo local/demo sin .env.local no pisa el
 * borrador guardado en localStorage.
 */
export function StoreSupabaseSync() {
  const hydrateFromServer = useStore((s) => s.hydrateFromServer);

  useEffect(() => {
    let active = true;
    fetch("/api/store/bootstrap", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (!active || !data?.ok || !data?.configured) return;
        hydrateFromServer({
          products: data.products,
          shippingZones: data.shippingZones,
          coupons: data.coupons,
          reviews: data.reviews,
          settings: data.settings,
        });
      })
      .catch(() => {
        // Silencioso: mantiene estado local
      });

    return () => {
      active = false;
    };
  }, [hydrateFromServer]);

  return null;
}
