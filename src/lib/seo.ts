import {
  INITIAL_PRODUCTS,
  INITIAL_REVIEWS,
  INITIAL_STORE_SETTINGS,
} from "@/lib/mock-data";
import {
  createSupabaseAdminClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import { Product, ProductReview } from "@/types/database";

const DEFAULT_SITE_URL = "https://mirtacosmetica.com";

export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!raw) return DEFAULT_SITE_URL;
  const normalized = raw.replace(/\/+$/, "");
  if (normalized.startsWith("http://") || normalized.startsWith("https://")) {
    return normalized;
  }
  return `https://${normalized}`;
}

export async function getPublicProducts(): Promise<Product[]> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = createSupabaseAdminClient();
      const { data, error } = await supabase
        .from("products")
        .select("*, variants:product_variants(*), images:product_images(*)")
        .eq("is_active", true)
        .order("created_at", { ascending: false });

      if (!error && Array.isArray(data) && data.length > 0) {
        return data as unknown as Product[];
      }
    } catch {
      // Fallback silencioso a datos locales si Supabase aún no tiene tablas sembradas
    }
  }

  return INITIAL_PRODUCTS.filter((p) => p.is_active);
}

export async function getPublicProductBySlug(
  slug: string
): Promise<Product | null> {
  const products = await getPublicProducts();
  return products.find((p) => p.slug === slug) ?? null;
}

export async function getPublicReviewsForProduct(
  productId: string
): Promise<ProductReview[]> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = createSupabaseAdminClient();
      const { data, error } = await supabase
        .from("reviews")
        .select("*")
        .eq("product_id", productId)
        .eq("is_approved", true)
        .order("created_at", { ascending: false });

      if (!error && Array.isArray(data) && data.length > 0) {
        return data as unknown as ProductReview[];
      }
    } catch {
      // Fallback a reseñas iniciales
    }
  }

  return INITIAL_REVIEWS.filter(
    (r) => r.product_id === productId && r.is_approved
  );
}

export function buildOrganizationJsonLd() {
  const siteUrl = getSiteUrl();
  const handle = INITIAL_STORE_SETTINGS.instagram_handle.replace(/^@/, "");

  return {
    "@context": "https://schema.org",
    "@type": "OnlineStore",
    name: INITIAL_STORE_SETTINGS.brand_name,
    alternateName: "Mirta Cosmetica",
    url: siteUrl,
    logo: `${siteUrl}/icon`,
    image: `${siteUrl}/opengraph-image`,
    description:
      "Tienda oficial de Mirta Cosmética en Argentina. Lencería de autor en puntilla y satén con empaque 100% discreto y Skin Care dermatológico consciente.",
    sameAs: [`https://www.instagram.com/${handle}`],
    address: {
      "@type": "PostalAddress",
      addressCountry: "AR",
    },
    areaServed: {
      "@type": "Country",
      name: "Argentina",
    },
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer service",
      areaServed: "AR",
      availableLanguage: ["Spanish"],
    },
  };
}

export function buildWebsiteJsonLd() {
  const siteUrl = getSiteUrl();

  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: INITIAL_STORE_SETTINGS.brand_name,
    url: siteUrl,
    inLanguage: "es-AR",
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${siteUrl}/catalogo?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

export function buildBreadcrumbJsonLd(
  items: { name: string; path: string }[]
) {
  const siteUrl = getSiteUrl();

  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: item.path.startsWith("http") ? item.path : `${siteUrl}${item.path}`,
    })),
  };
}

export function buildItemListJsonLd(products: Product[], listName: string) {
  const siteUrl = getSiteUrl();

  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: listName,
    numberOfItems: products.length,
    itemListElement: products.map((product, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: `${siteUrl}/producto/${product.slug}`,
      name: product.name,
    })),
  };
}

export function buildProductJsonLd(
  product: Product,
  reviews: ProductReview[]
) {
  const siteUrl = getSiteUrl();
  const productUrl = `${siteUrl}/producto/${product.slug}`;
  const totalStock = product.variants.reduce((acc, v) => acc + v.stock, 0);
  const prices = product.variants.map(
    (v) => v.price_override ?? product.base_price
  );
  const lowPrice = prices.length > 0 ? Math.min(...prices) : product.base_price;
  const highPrice =
    prices.length > 0 ? Math.max(...prices) : product.base_price;
  const primarySku = product.variants[0]?.sku || product.slug.toUpperCase();

  const images =
    product.images.length > 0
      ? product.images.map((img) => img.url)
      : [`${siteUrl}/opengraph-image`];

  const ratingCount = reviews.length || product.reviews_count || 0;
  const ratingValue =
    reviews.length > 0
      ? Number(
          (
            reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
          ).toFixed(1)
        )
      : product.rating_avg;

  const baseSchema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description || product.short_description,
    image: images,
    sku: primarySku,
    category: product.category_name,
    brand: {
      "@type": "Brand",
      name: INITIAL_STORE_SETTINGS.brand_name,
    },
    offers:
      lowPrice === highPrice
        ? {
            "@type": "Offer",
            url: productUrl,
            priceCurrency: "ARS",
            price: lowPrice,
            availability:
              totalStock > 0
                ? "https://schema.org/InStock"
                : "https://schema.org/OutOfStock",
            itemCondition: "https://schema.org/NewCondition",
            seller: {
              "@type": "Organization",
              name: INITIAL_STORE_SETTINGS.brand_name,
            },
            shippingDetails: {
              "@type": "OfferShippingDetails",
              shippingDestination: {
                "@type": "DefinedRegion",
                addressCountry: "AR",
              },
            },
          }
        : {
            "@type": "AggregateOffer",
            url: productUrl,
            priceCurrency: "ARS",
            lowPrice,
            highPrice,
            offerCount: product.variants.length,
            availability:
              totalStock > 0
                ? "https://schema.org/InStock"
                : "https://schema.org/OutOfStock",
          },
  };

  if (ratingCount > 0 && ratingValue) {
    baseSchema.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue,
      reviewCount: ratingCount,
      bestRating: 5,
      worstRating: 1,
    };
  }

  if (reviews.length > 0) {
    baseSchema.review = reviews.slice(0, 5).map((rev) => ({
      "@type": "Review",
      author: {
        "@type": "Person",
        name: rev.author_name,
      },
      datePublished: rev.created_at,
      reviewBody: rev.comment,
      reviewRating: {
        "@type": "Rating",
        ratingValue: rev.rating,
        bestRating: 5,
        worstRating: 1,
      },
    }));
  }

  return baseSchema;
}
