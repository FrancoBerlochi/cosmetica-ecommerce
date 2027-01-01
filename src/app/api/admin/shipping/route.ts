import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/auth/admin-guard";
import {
  createSupabaseAdminClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const shippingUpdateSchema = z.object({
  type: z.enum(["zone", "settings"]),
  zone: z
    .object({
      id: z.string(),
      name: z.string(),
      provinces: z.array(z.string()),
      home_delivery_price: z.number().min(0),
      branch_pickup_price: z.number().min(0),
      extra_kg_price: z.number().min(0),
      estimated_days: z.string(),
      is_active: z.boolean(),
    })
    .optional(),
  settings: z
    .object({
      free_shipping_threshold: z.number().min(0).optional(),
      correo_argentino_mode: z.enum(["database", "api", "hybrid"]).optional(),
    })
    .optional(),
});

export async function POST(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.authorized) return auth.response;

  try {
    const body = await request.json();
    const parsed = shippingUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Datos de tarifas inválidos" },
        { status: 400 }
      );
    }

    if (!isSupabaseConfigured()) {
      return NextResponse.json({ ok: true, localOnly: true });
    }

    const supabase = createSupabaseAdminClient();

    if (parsed.data.type === "zone" && parsed.data.zone) {
      const zData = parsed.data.zone;
      if (UUID_REGEX.test(zData.id)) {
        const { error } = await supabase
          .from("shipping_zones")
          .update({
            home_delivery_price: zData.home_delivery_price,
            branch_pickup_price: zData.branch_pickup_price,
            extra_kg_price: zData.extra_kg_price,
            estimated_days: zData.estimated_days,
            is_active: zData.is_active,
          })
          .eq("id", zData.id);
        if (error) {
          return NextResponse.json(
            { ok: false, error: error.message },
            { status: 500 }
          );
        }
      }
    }

    if (parsed.data.type === "settings" && parsed.data.settings) {
      const { error } = await supabase
        .from("store_settings")
        .update({
          ...parsed.data.settings,
          updated_at: new Date().toISOString(),
        })
        .eq("id", 1);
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
          error instanceof Error ? error.message : "Error guardando tarifas",
      },
      { status: 500 }
    );
  }
}
