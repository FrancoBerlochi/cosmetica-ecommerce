import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin-guard";
import {
  createSupabaseAdminClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.authorized) return auth.response;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ ok: true, configured: false, orders: [] });
  }

  try {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase
      .from("orders")
      .select("*, items:order_items(*)")
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: 500 }
      );
    }

    const orders = (data || []).map((o) => ({
      ...o,
      shipping_cost: Number(o.shipping_cost || 0),
      subtotal: Number(o.subtotal || 0),
      discount_amount: Number(o.discount_amount || 0),
      transfer_discount_amount: Number(o.transfer_discount_amount || 0),
      total: Number(o.total || 0),
      items: Array.isArray(o.items)
        ? o.items.map((item: Record<string, unknown>) => ({
            ...item,
            unit_price: Number(item.unit_price || 0),
            quantity: Number(item.quantity || 1),
            line_total: Number(item.line_total || 0),
          }))
        : [],
    }));

    return NextResponse.json({ ok: true, configured: true, orders });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error ? error.message : "Error obteniendo pedidos",
      },
      { status: 500 }
    );
  }
}
