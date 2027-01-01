import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createSupabaseAdminClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";

const reviewSchema = z.object({
  product_id: z.string().min(1),
  author_name: z.string().trim().min(2).max(80),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(5).max(1000),
  skin_type_context: z.string().max(80).optional(),
  size_purchased: z.string().max(40).optional(),
});

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: parsed.error.issues[0]?.message || "Reseña inválida.",
        },
        { status: 400 }
      );
    }

    if (isSupabaseConfigured() && UUID_REGEX.test(parsed.data.product_id)) {
      const supabase = createSupabaseAdminClient();
      const { data, error } = await supabase
        .from("reviews")
        .insert({
          product_id: parsed.data.product_id,
          author_name: parsed.data.author_name,
          rating: parsed.data.rating,
          comment: parsed.data.comment,
          skin_type_context: parsed.data.skin_type_context || null,
          size_purchased: parsed.data.size_purchased || null,
          verified_purchase: true,
          is_approved: true,
        })
        .select("*")
        .single();

      if (error) {
        return NextResponse.json(
          { ok: false, error: error.message },
          { status: 500 }
        );
      }

      return NextResponse.json({ ok: true, review: data });
    }

    return NextResponse.json({ ok: true, localOnly: true });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error ? error.message : "Error guardando reseña",
      },
      { status: 500 }
    );
  }
}
