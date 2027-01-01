import { NextResponse } from "next/server";
import {
  INITIAL_COUPONS,
  INITIAL_PRODUCTS,
  INITIAL_REVIEWS,
  INITIAL_SHIPPING_ZONES,
  INITIAL_STORE_SETTINGS,
} from "@/lib/mock-data";
import {
  createSupabaseAdminClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import { Product } from "@/types/database";

/**
 * Hidrata el catálogo, zonas de envío, cupones activos, reseñas aprobadas y
 * configuración pública desde Supabase cuando está configurado.
 */
export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({
      ok: true,
      configured: false,
      products: INITIAL_PRODUCTS,
      shippingZones: INITIAL_SHIPPING_ZONES,
      coupons: INITIAL_COUPONS,
      reviews: INITIAL_REVIEWS,
      settings: INITIAL_STORE_SETTINGS,
    });
  }

  try {
    const supabase = createSupabaseAdminClient();

    const [
      { data: productsData },
      { data: zonesData },
      { data: couponsData },
      { data: reviewsData },
      { data: settingsData },
    ] = await Promise.all([
      supabase
        .from("products")
        .select(
          "*, category:categories(name, slug), variants:product_variants(*), images:product_images(*)"
        )
        .eq("is_active", true)
        .order("created_at", { ascending: false }),
      supabase
        .from("shipping_zones")
        .select("*")
        .order("home_delivery_price", { ascending: true }),
      supabase.from("coupons").select("*").eq("is_active", true),
      supabase
        .from("reviews")
        .select("*")
        .eq("is_approved", true)
        .order("created_at", { ascending: false }),
      supabase.from("store_settings").select("*").eq("id", 1).maybeSingle(),
    ]);

    const mappedProducts: Product[] =
      Array.isArray(productsData) && productsData.length > 0
        ? productsData.map((row) => {
            const cat = row.category as
              | { name?: string; slug?: string }
              | null
              | undefined;
            return {
              id: row.id,
              name: row.name,
              slug: row.slug,
              short_description: row.short_description || "",
              description: row.description || "",
              category_id: row.category_id || "",
              category_name:
                cat?.name ||
                (row.product_type === "lingerie"
                  ? "Lencería de Autor"
                  : row.product_type === "skincare"
                  ? "Skin Care Consciente"
                  : "Kits & Rituales"),
              subcategory_slug: cat?.slug || row.product_type,
              product_type: row.product_type,
              base_price: Number(row.base_price),
              compare_at_price: row.compare_at_price
                ? Number(row.compare_at_price)
                : null,
              weight_grams: Number(row.weight_grams || 200),
              is_active: Boolean(row.is_active),
              is_featured: Boolean(row.is_featured),
              low_stock_threshold: Number(row.low_stock_threshold || 4),
              skin_types: row.skin_types || undefined,
              routine_step: row.routine_step || undefined,
              benefits: row.benefits || undefined,
              key_ingredients: row.key_ingredients || undefined,
              net_content: row.net_content || undefined,
              how_to_use: row.how_to_use || undefined,
              size_guide_type: row.size_guide_type || "none",
              fabric_composition: row.fabric_composition || undefined,
              care_instructions: row.care_instructions || undefined,
              discreet_shipping_badge: Boolean(row.discreet_shipping_badge),
              images: Array.isArray(row.images) ? row.images : [],
              variants: Array.isArray(row.variants)
                ? row.variants.map((v: Record<string, unknown>) => ({
                    ...v,
                    price_override: v.price_override
                      ? Number(v.price_override)
                      : null,
                    stock: Number(v.stock || 0),
                  }))
                : [],
              created_at: row.created_at,
            } as Product;
          })
        : INITIAL_PRODUCTS;

    return NextResponse.json({
      ok: true,
      configured: true,
      products: mappedProducts,
      shippingZones:
        Array.isArray(zonesData) && zonesData.length > 0
          ? zonesData.map((z) => ({
              ...z,
              home_delivery_price: Number(z.home_delivery_price),
              branch_pickup_price: Number(z.branch_pickup_price),
              extra_kg_price: Number(z.extra_kg_price),
            }))
          : INITIAL_SHIPPING_ZONES,
      coupons:
        Array.isArray(couponsData) && couponsData.length > 0
          ? couponsData.map((c) => ({
              ...c,
              discount_value: Number(c.discount_value),
              min_purchase_amount: Number(c.min_purchase_amount || 0),
            }))
          : INITIAL_COUPONS,
      reviews:
        Array.isArray(reviewsData) && reviewsData.length > 0
          ? reviewsData
          : INITIAL_REVIEWS,
      settings: settingsData
        ? {
            brand_name: settingsData.brand_name,
            tagline: settingsData.tagline,
            transfer_discount_percent: Number(
              settingsData.transfer_discount_percent
            ),
            free_shipping_threshold: Number(
              settingsData.free_shipping_threshold
            ),
            bank_name: settingsData.bank_name,
            bank_holder: settingsData.bank_holder,
            bank_cbu: settingsData.bank_cbu,
            bank_alias: settingsData.bank_alias,
            whatsapp_number: settingsData.whatsapp_number,
            instagram_handle: settingsData.instagram_handle,
            correo_argentino_mode: settingsData.correo_argentino_mode,
            discreet_shipping_notice: settingsData.discreet_shipping_notice,
          }
        : INITIAL_STORE_SETTINGS,
    });
  } catch (error) {
    console.warn("Aviso al hidratar desde Supabase, usando fallback:", error);
    return NextResponse.json({
      ok: true,
      configured: false,
      products: INITIAL_PRODUCTS,
      shippingZones: INITIAL_SHIPPING_ZONES,
      coupons: INITIAL_COUPONS,
      reviews: INITIAL_REVIEWS,
      settings: INITIAL_STORE_SETTINGS,
    });
  }
}
