import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { MercadoPagoConfig, Payment } from "mercadopago";
import { sendPaymentApprovedEmail } from "@/lib/email/resend";
import {
  createSupabaseAdminClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";

/**
 * Valida la firma HMAC-SHA256 oficial de Mercado Pago (header x-signature)
 * cuando MP_WEBHOOK_SECRET está configurado en variables de entorno.
 */
function verifyMercadoPagoSignature(
  request: Request,
  dataId: string | null
): boolean {
  const secret = process.env.MP_WEBHOOK_SECRET;
  if (!secret || secret.includes("tu-webhook-secret")) {
    return true; // Modo desarrollo sin secret configurado
  }

  const xSignature = request.headers.get("x-signature");
  const xRequestId = request.headers.get("x-request-id");
  if (!xSignature || !xRequestId || !dataId) return false;

  let ts = "";
  let v1 = "";
  for (const part of xSignature.split(",")) {
    const [key, value] = part.split("=").map((s) => s.trim());
    if (key === "ts") ts = value;
    if (key === "v1") v1 = value;
  }
  if (!ts || !v1) return false;

  const manifest = `id:${dataId.toLowerCase()};request-id:${xRequestId};ts:${ts};`;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(manifest)
    .digest("hex");

  const expectedBuf = Buffer.from(expected, "utf8");
  const receivedBuf = Buffer.from(v1, "utf8");
  if (expectedBuf.length !== receivedBuf.length) return false;

  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

/**
 * Webhook oficial de Mercado Pago para recibir notificaciones de pago (payment.created / payment.updated)
 * Valida firma x-signature, garantiza idempotencia, actualiza la orden en Supabase,
 * descuenta el stock de las variantes y envía el email con Resend.
 */
export async function POST(request: Request) {
  try {
    const url = new URL(request.url);
    const topic = url.searchParams.get("topic") || url.searchParams.get("type");
    const queryId =
      url.searchParams.get("id") || url.searchParams.get("data.id");

    const body = await request.json().catch(() => ({}));
    const paymentId = queryId || body?.data?.id || body?.id;
    const actionType = topic || body?.type || body?.action;

    if (!paymentId || !String(actionType).includes("payment")) {
      return NextResponse.json({ received: true });
    }

    if (!verifyMercadoPagoSignature(request, String(paymentId))) {
      return NextResponse.json(
        { received: false, error: "Invalid webhook signature" },
        { status: 401 }
      );
    }

    const mpAccessToken = process.env.MP_ACCESS_TOKEN;
    if (!mpAccessToken || mpAccessToken.includes("tu-access-token")) {
      return NextResponse.json({ received: true, mode: "sandbox_unconfigured" });
    }

    const client = new MercadoPagoConfig({ accessToken: mpAccessToken });
    const paymentApi = new Payment(client);
    const paymentInfo = await paymentApi.get({ id: String(paymentId) });

    const externalReference = paymentInfo.external_reference;
    const status = paymentInfo.status; // 'approved' | 'pending' | 'rejected'

    if (externalReference && isSupabaseConfigured()) {
      const supabase = createSupabaseAdminClient();

      // Idempotencia: evitar descontar stock y reenviar email si el pago ya estaba aprobado
      const { data: existingOrder } = await supabase
        .from("orders")
        .select("payment_status, mp_payment_id")
        .eq("order_number", externalReference)
        .single();

      if (existingOrder?.payment_status === "approved") {
        return NextResponse.json({ received: true, status, duplicate: true });
      }

      const mappedPaymentStatus =
        status === "approved"
          ? "approved"
          : status === "rejected"
          ? "rejected"
          : "pending";
      const mappedOrderStatus =
        status === "approved" ? "paid" : "awaiting_payment";

      const { data: updatedOrder } = await supabase
        .from("orders")
        .update({
          payment_status: mappedPaymentStatus,
          order_status: mappedOrderStatus,
          mp_payment_id: String(paymentId),
          updated_at: new Date().toISOString(),
        })
        .eq("order_number", externalReference)
        .select("*, order_items(*)")
        .single();

      if (status === "approved" && updatedOrder) {
        // Descontar stock por variante en Supabase
        const items = Array.isArray(updatedOrder.order_items)
          ? updatedOrder.order_items
          : [];
        for (const item of items) {
          if (item.variant_id) {
            await supabase.rpc("decrement_variant_stock", {
              p_variant_id: item.variant_id,
              p_quantity: item.quantity,
            });
          }
        }

        // Disparar email de pago acreditado vía Resend
        await sendPaymentApprovedEmail({
          ...updatedOrder,
          items,
        });
      }
    }

    return NextResponse.json({ received: true, status });
  } catch (error) {
    console.error("Error en Webhook de Mercado Pago:", error);
    return NextResponse.json(
      { received: false, error: "Webhook processing error" },
      { status: 200 }
    );
  }
}
