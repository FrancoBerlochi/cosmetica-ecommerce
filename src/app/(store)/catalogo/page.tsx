import React from "react";
import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/JsonLd";
import { CatalogClient } from "@/components/store/CatalogClient";
import {
  buildBreadcrumbJsonLd,
  buildItemListJsonLd,
  getPublicProducts,
} from "@/lib/seo";

interface CatalogoPageProps {
  searchParams: Promise<{ categoria?: string; q?: string }>;
}

const CATEGORY_SEO: Record<
  string,
  { title: string; description: string; canonical: string; label: string }
> = {
  lenceria: {
    title: "Lencería de Autor — Conjuntos, Bodys y Encaje",
    description:
      "Conjuntos de puntilla francesa, bodys y lencería de autor en talles del 85 al 105. Empaque 100% discreto sin logos y envíos a toda Argentina por Correo Argentino.",
    canonical: "/catalogo?categoria=lenceria",
    label: "Lencería de Autor",
  },
  skincare: {
    title: "Skin Care Consciente — Sérums, Limpiadores y Cremas",
    description:
      "Fórmulas dermatológicas cruelty-free con ácido hialurónico, niacinamida y activos botánicos para cada tipo de piel. Envíos a todo el país por Correo Argentino.",
    canonical: "/catalogo?categoria=skincare",
    label: "Skin Care Facial",
  },
  kits: {
    title: "Kits & Rituales en Promoción",
    description:
      "Combos de Skin Care y rituales de lencería con descuento especial. Aprovechá 15% OFF adicional por transferencia bancaria y envío por Correo Argentino.",
    canonical: "/catalogo?categoria=kits",
    label: "Kits & Rituales",
  },
};

export async function generateMetadata({
  searchParams,
}: CatalogoPageProps): Promise<Metadata> {
  const { categoria, q } = await searchParams;

  if (q && q.trim().length > 0) {
    return {
      title: `Resultados para "${q.trim()}"`,
      description: `Explorá productos de Mirta Cosmética relacionados con "${q.trim()}".`,
      robots: {
        index: false,
        follow: true,
      },
      alternates: {
        canonical: "/catalogo",
      },
    };
  }

  const cat = categoria ? CATEGORY_SEO[categoria.toLowerCase()] : undefined;
  if (cat) {
    return {
      title: cat.title,
      description: cat.description,
      alternates: {
        canonical: cat.canonical,
      },
      openGraph: {
        title: `${cat.title} | Mirta Cosmética`,
        description: cat.description,
        url: cat.canonical,
      },
    };
  }

  return {
    title: "Catálogo Completo de Lencería y Skin Care",
    description:
      "Explorá toda la colección de Mirta Cosmética: lencería de puntilla talles 85 al 105, sérums y cremas dermatológicas, y kits en promoción con envío a toda Argentina.",
    alternates: {
      canonical: "/catalogo",
    },
    openGraph: {
      title: "Catálogo Completo | Mirta Cosmética",
      description:
        "Lencería de autor con empaque discreto y Skin Care consciente. Envíos a toda Argentina por Correo Argentino.",
      url: "/catalogo",
    },
  };
}

export default async function CatalogoPage({
  searchParams,
}: CatalogoPageProps) {
  const { categoria } = await searchParams;
  const products = await getPublicProducts();

  const catKey = categoria?.toLowerCase() || "";
  const catSeo = CATEGORY_SEO[catKey];

  const scopedProducts =
    catKey === "lenceria"
      ? products.filter((p) => p.product_type === "lingerie")
      : catKey === "skincare"
      ? products.filter((p) => p.product_type === "skincare")
      : catKey === "kits"
      ? products.filter((p) => p.product_type === "bundle")
      : products;

  const breadcrumbs = [
    { name: "Inicio", path: "/" },
    { name: "Catálogo", path: "/catalogo" },
    ...(catSeo ? [{ name: catSeo.label, path: catSeo.canonical }] : []),
  ];

  return (
    <>
      <JsonLd
        data={[
          buildBreadcrumbJsonLd(breadcrumbs),
          buildItemListJsonLd(
            scopedProducts,
            catSeo ? catSeo.title : "Catálogo Mirta Cosmética"
          ),
        ]}
      />
      <CatalogClient />
    </>
  );
}
