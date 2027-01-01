import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/auth/admin-guard";
import {
  createSupabaseAdminClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const variantSchema = z.object({
  id: z.string().optional(),
  sku: z.string().min(1),
  size: z.string().min(1),
  color_name: z.string().min(1),
  color_hex: z.string().min(4),
  price_override: z.number().min(0).nullable().optional(),
  stock: z.number().int().min(0),
});

const productUpsertSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(2),
  slug: z.string().min(2),
  short_description: z.string().optional(),
  description: z.string().min(2),
  product_type: z.enum(["lingerie", "skincare", "bundle"]),
  base_price: z.number().min(0),
  compare_at_price: z.number().min(0).nullable().optional(),
  weight_grams: z.number().int().min(10).default(200),
  is_active: z.boolean().default(true),
  is_featured: z.boolean().default(false),
  low_stock_threshold: z.number().int().min(0).default(4),
  skin_types: z.array(z.string()).optional(),
  routine_step: z.string().nullable().optional(),
  key_ingredients: z.array(z.string()).optional(),
  discreet_shipping_badge: z.boolean().default(true),
  image_url: z.string().optional(),
  variants: z.array(variantSchema).min(1),
});

const stockPatchSchema = z.object({
  variantId: z.string().min(1),
  stock: z.number().int().min(0),
});

export async function POST(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.authorized) return auth.response;

  try {
    const body = await request.json();
    const parsed = productUpsertSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: parsed.error.issues[0]?.message || "Datos de producto inválidos",
        },
        { status: 400 }
      );
    }

    if (!isSupabaseConfigured()) {
      return NextResponse.json({ ok: true, localOnly: true });
    }

    const p = parsed.data;
    const supabase = createSupabaseAdminClient();

    // Resolver category_id real por product_type
    const { data: cat } = await supabase
      .from("categories")
      .select("id")
      .eq("product_type", p.product_type)
      .limit(1)
      .maybeSingle();

    const isExistingUuid = Boolean(p.id && UUID_REGEX.test(p.id));
    const productPayload = {
      name: p.name,
      slug: p.slug,
      short_description: p.short_description || p.name,
      description: p.description,
      category_id: cat?.id || null,
      product_type: p.product_type,
      base_price: p.base_price,
      compare_at_price: p.compare_at_price ?? null,
      weight_grams: p.weight_grams,
      is_active: p.is_active,
      is_featured: p.is_featured,
      low_stock_threshold: p.low_stock_threshold,
      skin_types: p.skin_types ?? [],
      routine_step: p.routine_step ?? null,
      key_ingredients: p.key_ingredients ?? [],
      discreet_shipping_badge: p.discreet_shipping_badge,
      updated_at: new Date().toISOString(),
    };

    let productId: string;

    if (isExistingUuid && p.id) {
      const { data: updated, error } = await supabase
        .from("products")
        .update(productPayload)
        .eq("id", p.id)
        .select("id")
        .single();
      if (error || !updated) {
        return NextResponse.json(
          { ok: false, error: error?.message || "No se pudo actualizar" },
          { status: 500 }
        );
      }
      productId = updated.id;
    } else {
      const { data: created, error } = await supabase
        .from("products")
        .insert(productPayload)
        .select("id")
        .single();
      if (error || !created) {
        return NextResponse.json(
          { ok: false, error: error?.message || "No se pudo crear el producto" },
          { status: 500 }
        );
      }
      productId = created.id;
    }

    // Sincronizar imagen principal
    if (p.image_url) {
      await supabase
        .from("product_images")
        .delete()
        .eq("product_id", productId);
      await supabase.from("product_images").insert({
        product_id: productId,
        url: p.image_url,
        alt_text: p.name,
        display_order: 1,
      });
    }

    // Sincronizar variantes por SKU (upsert)
    for (const v of p.variants) {
      await supabase.from("product_variants").upsert(
        {
          ...(v.id && UUID_REGEX.test(v.id) ? { id: v.id } : {}),
          product_id: productId,
          sku: v.sku,
          size: v.size,
          color_name: v.color_name,
          color_hex: v.color_hex,
          price_override: v.price_override ?? null,
          stock: v.stock,
        },
        { onConflict: "sku" }
      );
    }

    return NextResponse.json({ ok: true, productId });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error ? error.message : "Error guardando producto",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.authorized) return auth.response;

  try {
    const body = await request.json();
    const parsed = stockPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Datos de stock inválidos" },
        { status: 400 }
      );
    }

    if (isSupabaseConfigured() && UUID_REGEX.test(parsed.data.variantId)) {
      const supabase = createSupabaseAdminClient();
      const { error } = await supabase
        .from("product_variants")
        .update({ stock: parsed.data.stock })
        .eq("id", parsed.data.variantId);
      if (error) {
        return NextResponse.json(
          { ok: false, error: error.message },
          { status: 500 }
        );
      }
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error ? error.message : "Error actualizando stock",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.authorized) return auth.response;

  const { searchParams } = new URL(request.url);
  const productId = searchParams.get("id") || "";

  if (!productId) {
    return NextResponse.json(
      { ok: false, error: "Falta el ID del producto" },
      { status: 400 }
    );
  }

  if (isSupabaseConfigured() && UUID_REGEX.test(productId)) {
    const supabase = createSupabaseAdminClient();
    const { error } = await supabase
      .from("products")
      .delete()
      .eq("id", productId);
    if (error) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: 500 }
      );
    }
  }

  return NextResponse.json({ ok: true });
}
