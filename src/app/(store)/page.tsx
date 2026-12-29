import React from "react";
import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/JsonLd";
import { HomeClient } from "@/components/store/HomeClient";
import { buildItemListJsonLd, getPublicProducts } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Mirta Cosmética | Lencería de Autor & Skin Care Consciente",
  description:
    "Descubrí lencería de autor en puntilla francesa y fórmulas de Skin Care dermatológico en Mirta Cosmética. Envíos a toda Argentina por Correo Argentino con empaque 100% discreto y 15% OFF por transferencia.",
  alternates: {
    canonical: "/",
  },
};

export default async function HomePage() {
  const products = await getPublicProducts();
  const featured = products.filter((p) => p.is_featured).slice(0, 8);

  return (
    <>
      <JsonLd
        data={buildItemListJsonLd(
          featured.length > 0 ? featured : products.slice(0, 8),
          "Productos Destacados — Mirta Cosmética"
        )}
      />
      <HomeClient />
    </>
  );
}
