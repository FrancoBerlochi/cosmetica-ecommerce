import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/seo/JsonLd";
import { ProductDetailClient } from "@/components/store/ProductDetailClient";
import {
  buildBreadcrumbJsonLd,
  buildProductJsonLd,
  getPublicProductBySlug,
  getPublicProducts,
  getPublicReviewsForProduct,
} from "@/lib/seo";
import { formatARS } from "@/lib/utils";

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  const products = await getPublicProducts();
  return products.map((product) => ({ slug: product.slug }));
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await getPublicProductBySlug(slug);

  if (!product) {
    return {
      title: "Producto no encontrado",
      description: "El producto que buscás no está disponible en Mirta Cosmética.",
      robots: {
        index: false,
        follow: true,
      },
    };
  }

  const priceLabel = formatARS(product.base_price);
  const seoDescription =
    product.short_description ||
    product.description.slice(0, 155) ||
    `${product.name} en Mirta Cosmética (${priceLabel}). Envíos a toda Argentina por Correo Argentino con empaque 100% discreto.`;

  const primaryImage = product.images[0]?.url;

  return {
    title: `${product.name} — ${product.category_name}`,
    description: `${seoDescription} · ${priceLabel} · Envíos a toda Argentina por Correo Argentino.`,
    keywords: [
      product.name,
      product.category_name,
      "Mirta Cosmética",
      ...(product.key_ingredients || []),
      ...(product.skin_types || []).map((st) => `piel ${st}`),
    ],
    alternates: {
      canonical: `/producto/${product.slug}`,
    },
    openGraph: {
      type: "website",
      locale: "es_AR",
      url: `/producto/${product.slug}`,
      title: `${product.name} (${priceLabel}) | Mirta Cosmética`,
      description: seoDescription,
      images: primaryImage
        ? [
            {
              url: primaryImage,
              width: 1000,
              height: 1250,
              alt: product.images[0]?.alt_text || product.name,
            },
          ]
        : [{ url: "/opengraph-image", width: 1200, height: 630 }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${product.name} (${priceLabel}) | Mirta Cosmética`,
      description: seoDescription,
      images: primaryImage ? [primaryImage] : ["/opengraph-image"],
    },
  };
}

export default async function ProductDetailPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = await getPublicProductBySlug(slug);

  if (!product) {
    notFound();
  }

  const reviews = await getPublicReviewsForProduct(product.id);

  const categoryPath =
    product.product_type === "lingerie"
      ? "/catalogo?categoria=lenceria"
      : product.product_type === "skincare"
      ? "/catalogo?categoria=skincare"
      : "/catalogo?categoria=kits";

  const breadcrumbs = [
    { name: "Inicio", path: "/" },
    { name: product.category_name, path: categoryPath },
    { name: product.name, path: `/producto/${product.slug}` },
  ];

  return (
    <>
      <JsonLd
        data={[
          buildProductJsonLd(product, reviews),
          buildBreadcrumbJsonLd(breadcrumbs),
        ]}
      />
      <ProductDetailClient key={product.id} initialProduct={product} />
    </>
  );
}
