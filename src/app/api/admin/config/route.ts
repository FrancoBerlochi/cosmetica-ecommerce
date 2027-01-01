import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/auth/admin-guard";
import {
  createSupabaseAdminClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("save_settings"),
    settings: z.object({
      transfer_discount_percent: z.number().min(0).max(80).optional(),
      bank_alias: z.string().min(2).optional(),
      bank_cbu: z.string().min(6).optional(),
      bank_name: z.string().min(2).optional(),
      bank_holder: z.string().min(2).optional(),
      whatsapp_number: z.string().min(6).optional(),
      discreet_shipping_notice: z.string().min(5).optional(),
    }),
  }),
  z.object({
    action: z.literal("create_coupon"),
    coupon: z.object({
      code: z.string().trim().min(2).max(40),
      description: z.string().optional(),
      discount_type: z.enum(["percentage", "fixed"]),
      discount_value: z.number().positive(),
      min_purchase_amount: z.number().min(0).default(0),
      max_uses: z.number().int().positive().nullable().optional(),
    }),
  }),
  z.object({
    action: z.literal("delete_coupon"),
    couponId: z.string().min(1),
  }),
  z.object({
    action: z.literal("toggle_review"),
    reviewId: z.string().min(1),
    isApproved: z.boolean(),
  }),
]);

export async function POST(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.authorized) return auth.response;

  try {
    const body = await request.json();
    const parsed = actionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: parsed.error.issues[0]?.message || "Acción inválida",
        },
        { status: 400 }
      );
    }

    if (!isSupabaseConfigured()) {
      return NextResponse.json({ ok: true, localOnly: true });
    }

    const supabase = createSupabaseAdminClient();
    const data = parsed.data;

    if (data.action === "save_settings") {
      const { error } = await supabase
        .from("store_settings")
        .update({
          ...data.settings,
          updated_at: new Date().toISOString(),
        })
        .eq("id", 1);
      if (error) {
        return NextResponse.json(
          { ok: false, error: error.message },
          { status: 500 }
        );
      }
      return NextResponse.json({ ok: true });
    }

    if (data.action === "create_coupon") {
      const { data: inserted, error } = await supabase
        .from("coupons")
        .upsert(
          {
            code: data.coupon.code.toUpperCase(),
            description:
              data.coupon.description ||
              `${data.coupon.discount_value}% OFF en toda la tienda`,
            discount_type: data.coupon.discount_type,
            discount_value: data.coupon.discount_value,
            min_purchase_amount: data.coupon.min_purchase_amount,
            max_uses: data.coupon.max_uses ?? 100,
            is_active: true,
          },
          { onConflict: "code" }
        )
        .select("*")
        .single();

      if (error) {
        return NextResponse.json(
          { ok: false, error: error.message },
          { status: 500 }
        );
      }
      return NextResponse.json({ ok: true, coupon: inserted });
    }

    if (data.action === "delete_coupon") {
      if (UUID_REGEX.test(data.couponId)) {
        const { error } = await supabase
          .from("coupons")
          .delete()
          .eq("id", data.couponId);
        if (error) {
          return NextResponse.json(
            { ok: false, error: error.message },
            { status: 500 }
          );
        }
      }
      return NextResponse.json({ ok: true });
    }

    if (data.action === "toggle_review") {
      if (UUID_REGEX.test(data.reviewId)) {
        const { error } = await supabase
          .from("reviews")
          .update({ is_approved: data.isApproved })
          .eq("id", data.reviewId);
        if (error) {
          return NextResponse.json(
            { ok: false, error: error.message },
            { status: 500 }
          );
        }
      }
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "Error procesando configuración",
      },
      { status: 500 }
    );
  }
}
