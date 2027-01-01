import { NextResponse } from "next/server";
import {
  createSupabaseAdminClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";

/**
 * Consulta pública de seguimiento por número de orden o código Track & Trace.
 * Devuelve únicamente información no sensible (sin DNI, email, teléfono ni calle exacta).
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawQuery = (searchParams.get("q") || "").trim();

  if (!rawQuery || rawQuery.length < 4) {
    return NextResponse.json(
      { ok: false, error: "Ingresá un número de orden o código válido." },
      { status: 400 }
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ ok: true, configured: false, order: null });
  }

  try {
    const supabase = createSupabaseAdminClient();
    const upper = rawQuery.toUpperCase();

    const { data, error } = await supabase
      .from("orders")
      .select(
        "order_number, customer_name, shipping_method, shipping_address, order_status, payment_status, tracking_number, tracking_sent_at, total, discreet_packaging, created_at"
      )
      .or(`order_number.ilike.${upper},tracking_number.ilike.${upper}`)
      .limit(1)
      .maybeSingle();

    if (error || !data) {
      return NextResponse.json({ ok: true, configured: true, order: null });
    }

    const firstName = String(data.customer_name || "").split(" ")[0] || "Cliente";
    const addr = (data.shipping_address || {}) as {
      city?: string;
      province?: string;
      branchName?: string;
    };

    return NextResponse.json({
      ok: true,
      configured: true,
      order: {
        order_number: data.order_number,
        customer_name: firstName,
        shipping_method: data.shipping_method,
        shipping_address: {
          city: addr.city || "",
          province: addr.province || "",
          branchName: addr.branchName || undefined,
        },
        order_status: data.order_status,
        payment_status: data.payment_status,
        tracking_number: data.tracking_number,
        tracking_sent_at: data.tracking_sent_at,
        total: Number(data.total),
        discreet_packaging: Boolean(data.discreet_packaging),
        created_at: data.created_at,
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "Error consultando el seguimiento",
      },
      { status: 500 }
    );
  }
}
