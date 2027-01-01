import { NextResponse } from "next/server";
import { MercadoPagoConfig, Preference } from "mercadopago";
import { z } from "zod";
import { sendOrderConfirmationEmail } from "@/lib/email/resend";
import {
  INITIAL_SHIPPING_ZONES,
  INITIAL_STORE_SETTINGS,
} from "@/lib/mock-data";
import { calculateCorreoArgentinoQuotes } from "@/lib/shipping/correo-argentino";
import {
  createSupabaseAdminClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Order, ShippingZone, StoreSettings } from "@/types/database";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const checkoutOrderSchema = z.object({
  order: z.object({
    order_number: z.string().min(3).max(40),
    customer_email: z.string().email("Correo electrónico inválido"),
    customer_name: z.string().min(2).max(120),
    customer_phone: z.string().min(6).max(30),
    customer_dni: z.string().min(6).max(20),
    shipping_method: z.enum(["correo_domicilio", "correo_sucursal"]),
    shipping_address: z.object({
      street: z.string().min(1),
      number: z.string().min(1),
      floor: z.string().optional(),
      city: z.string().min(1),
      province: z.string().min(2),
      postalCode: z.string().min(3),
      branchName: z.string().optional(),
      branchCode: z.string().optional(),
      observations: z.string().optional(),
    }),
    shipping_cost: z.number().min(0),
    discreet_packaging: z.boolean().default(true),
    payment_method: z.enum(["mercadopago", "bank_transfer"]),
    coupon_code: z.string().nullable().optional(),
    subtotal: z.number().min(0),
    discount_amount: z.number().min(0),
    transfer_discount_amount: z.number().min(0),
    total: z.number().min(0),
    notes: z.string().nullable().optional(),
    items: z
      .array(
        z.object({
          product_id: z.string().min(1),
          variant_id: z.string().min(1),
          product_name: z.string().min(1),
          variant_label: z.string().min(1),
          unit_price: z.number().min(0),
          quantity: z.number().int().positive(),
          line_total: z.number().min(0),
        })
      )
      .min(1, "El pedido debe incluir al menos un producto"),
  }),
});

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      order: Order;
      settings?: StoreSettings;
    };

    const parsed = checkoutOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error:
            parsed.error.issues[0]?.message ||
            "Datos del pedido inválidos. Revisá el formulario.",
        },
        { status: 400 }
      );
    }

    const clientOrder = body.order;
    const siteUrl =
      process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

    // Orden autoritativa que se construirá desde BD cuando Supabase esté activo
    let authoritativeOrder: Order = {
      ...clientOrder,
      payment_status: "pending",
      order_status: "awaiting_payment",
    };
    let authoritativeSettings: StoreSettings =
      body.settings || INITIAL_STORE_SETTINGS;

    // 1. Si Supabase está configurado, recalculamos precios, stock, cupón y envío en el servidor
    if (isSupabaseConfigured()) {
      const supabase = createSupabaseAdminClient();

      // Asociar usuario autenticado si existe sesión
      let authenticatedUserId: string | null = null;
      try {
        const serverSupabase = await createSupabaseServerClient();
        const {
          data: { user },
        } = await serverSupabase.auth.getUser();
        authenticatedUserId = user?.id ?? null;
      } catch {
        // Guest checkout
      }

      // Leer configuración y zonas de envío reales desde BD
      const [{ data: dbSettings }, { data: dbZones }] = await Promise.all([
        supabase.from("store_settings").select("*").eq("id", 1).maybeSingle(),
        supabase.from("shipping_zones").select("*").eq("is_active", true),
      ]);

      if (dbSettings) {
        authoritativeSettings = {
          brand_name: dbSettings.brand_name,
          tagline: dbSettings.tagline,
          transfer_discount_percent: Number(
            dbSettings.transfer_discount_percent
          ),
          free_shipping_threshold: Number(dbSettings.free_shipping_threshold),
          bank_name: dbSettings.bank_name,
          bank_holder: dbSettings.bank_holder,
          bank_cbu: dbSettings.bank_cbu,
          bank_alias: dbSettings.bank_alias,
          whatsapp_number: dbSettings.whatsapp_number,
          instagram_handle: dbSettings.instagram_handle,
          correo_argentino_mode: dbSettings.correo_argentino_mode,
          discreet_shipping_notice: dbSettings.discreet_shipping_notice,
        };
      }

      // Verificar precios y stock reales si los IDs son UUIDs de Supabase
      const allUuids = clientOrder.items.every(
        (i) => UUID_REGEX.test(i.variant_id) && UUID_REGEX.test(i.product_id)
      );

      let totalWeightGrams = 250 * clientOrder.items.length;

      if (allUuids) {
        const variantIds = clientOrder.items.map((i) => i.variant_id);
        const { data: dbVariants, error: varErr } = await supabase
          .from("product_variants")
          .select(
            "id, product_id, size, color_name, price_override, stock, product:products(id, name, base_price, weight_grams, is_active)"
          )
          .in("id", variantIds);

        if (varErr || !dbVariants || dbVariants.length === 0) {
          return NextResponse.json(
            {
              ok: false,
              error:
                "No se pudieron validar los productos seleccionados en el catálogo.",
            },
            { status: 400 }
          );
        }

        const verifiedItems: Order["items"] = [];
        totalWeightGrams = 0;

        for (const reqItem of clientOrder.items) {
          const found = dbVariants.find((v) => v.id === reqItem.variant_id);
          const prod = (
            found?.product as unknown as {
              id: string;
              name: string;
              base_price: number;
              weight_grams: number;
              is_active: boolean;
            } | null
          );

          if (!found || !prod || !prod.is_active) {
            return NextResponse.json(
              {
                ok: false,
                error: `El producto "${reqItem.product_name}" ya no está disponible.`,
              },
              { status: 400 }
            );
          }

          if (Number(found.stock) < reqItem.quantity) {
            return NextResponse.json(
              {
                ok: false,
                error: `Stock insuficiente para "${prod.name}" (${found.size}). Disponibles: ${found.stock}.`,
              },
              { status: 409 }
            );
          }

          const realPrice = Number(found.price_override ?? prod.base_price);
          totalWeightGrams += Number(prod.weight_grams || 200) * reqItem.quantity;

          verifiedItems.push({
            id: reqItem.id,
            product_id: prod.id,
            variant_id: found.id,
            product_name: prod.name,
            variant_label: `${found.size} · ${found.color_name}`,
            unit_price: realPrice,
            quantity: reqItem.quantity,
            line_total: realPrice * reqItem.quantity,
            image: reqItem.image,
          });
        }

        const realSubtotal = verifiedItems.reduce(
          (sum, item) => sum + item.line_total,
          0
        );

        // Validar cupón real en PostgreSQL
        let realCouponDiscount = 0;
        let validatedCouponCode: string | null = null;
        if (clientOrder.coupon_code) {
          const { data: dbCoupon } = await supabase
            .from("coupons")
            .select("*")
            .ilike("code", clientOrder.coupon_code.trim())
            .eq("is_active", true)
            .maybeSingle();

          const now = Date.now();
          const notExpired =
            !dbCoupon?.expires_at ||
            new Date(dbCoupon.expires_at).getTime() >= now;
          const underMaxUses =
            !dbCoupon?.max_uses ||
            Number(dbCoupon.used_count || 0) < Number(dbCoupon.max_uses);

          if (
            dbCoupon &&
            notExpired &&
            underMaxUses &&
            realSubtotal >= Number(dbCoupon.min_purchase_amount || 0)
          ) {
            validatedCouponCode = dbCoupon.code;
            realCouponDiscount =
              dbCoupon.discount_type === "percentage"
                ? Math.round(
                    (realSubtotal * Number(dbCoupon.discount_value)) / 100
                  )
                : Math.min(realSubtotal, Number(dbCoupon.discount_value));
          }
        }

        // Recalcular costo real de envío con zonas de BD
        const mappedZones: ShippingZone[] =
          Array.isArray(dbZones) && dbZones.length > 0
            ? dbZones.map((z) => ({
                id: z.id,
                name: z.name,
                provinces: z.provinces,
                home_delivery_price: Number(z.home_delivery_price),
                branch_pickup_price: Number(z.branch_pickup_price),
                extra_kg_price: Number(z.extra_kg_price),
                estimated_days: z.estimated_days,
                is_active: Boolean(z.is_active),
              }))
            : INITIAL_SHIPPING_ZONES;

        const quotes = await calculateCorreoArgentinoQuotes({
          province: clientOrder.shipping_address.province,
          postalCode: clientOrder.shipping_address.postalCode,
          totalWeightGrams,
          cartSubtotal: realSubtotal,
          freeShippingThreshold: authoritativeSettings.free_shipping_threshold,
          zones: mappedZones,
        });

        const matchedQuote =
          quotes.find((q) => q.method === clientOrder.shipping_method) ||
          quotes[0];
        const realShippingCost = matchedQuote ? matchedQuote.price : 0;

        const afterCoupon = Math.max(0, realSubtotal - realCouponDiscount);
        const realTransferDiscount =
          clientOrder.payment_method === "bank_transfer"
            ? Math.round(
                (afterCoupon * authoritativeSettings.transfer_discount_percent) /
                  100
              )
            : 0;

        const realTotal = Math.max(
          0,
          afterCoupon - realTransferDiscount + realShippingCost
        );

        authoritativeOrder = {
          ...authoritativeOrder,
          user_id: authenticatedUserId,
          items: verifiedItems,
          coupon_code: validatedCouponCode,
          subtotal: realSubtotal,
          discount_amount: realCouponDiscount,
          transfer_discount_amount: realTransferDiscount,
          shipping_cost: realShippingCost,
          total: realTotal,
        };
      }

      // Persistir la orden en PostgreSQL
      try {
        const { data: insertedOrder, error: insertErr } = await supabase
          .from("orders")
          .insert({
            order_number: authoritativeOrder.order_number,
            user_id: authoritativeOrder.user_id ?? null,
            customer_email: authoritativeOrder.customer_email,
            customer_name: authoritativeOrder.customer_name,
            customer_phone: authoritativeOrder.customer_phone,
            customer_dni: authoritativeOrder.customer_dni,
            shipping_method: authoritativeOrder.shipping_method,
            shipping_address: authoritativeOrder.shipping_address,
            shipping_cost: authoritativeOrder.shipping_cost,
            discreet_packaging: authoritativeOrder.discreet_packaging,
            payment_method: authoritativeOrder.payment_method,
            payment_status: "pending",
            coupon_code: authoritativeOrder.coupon_code ?? null,
            subtotal: authoritativeOrder.subtotal,
            discount_amount: authoritativeOrder.discount_amount,
            transfer_discount_amount:
              authoritativeOrder.transfer_discount_amount,
            total: authoritativeOrder.total,
            order_status: "awaiting_payment",
            notes: authoritativeOrder.notes ?? null,
          })
          .select("id")
          .single();

        if (!insertErr && insertedOrder?.id) {
          await supabase.from("order_items").insert(
            authoritativeOrder.items.map((item) => ({
              order_id: insertedOrder.id,
              product_id: UUID_REGEX.test(item.product_id)
                ? item.product_id
                : null,
              variant_id: UUID_REGEX.test(item.variant_id)
                ? item.variant_id
                : null,
              product_name: item.product_name,
              variant_label: item.variant_label,
              unit_price: item.unit_price,
              quantity: item.quantity,
              line_total: item.line_total,
            }))
          );
        }
      } catch (dbErr) {
        console.warn("Aviso al guardar en Supabase:", dbErr);
      }
    }

    // 2. Enviar Email de Confirmación de Orden con Resend (usando datos bancarios autoritativos del servidor)
    const emailResult = await sendOrderConfirmationEmail(
      authoritativeOrder,
      authoritativeSettings
    );

    // 3. Si el método es Transferencia Bancaria, redirigimos directo a la pantalla de éxito con Alias/CBU
    if (authoritativeOrder.payment_method === "bank_transfer") {
      return NextResponse.json({
        ok: true,
        paymentMethod: "bank_transfer",
        order: authoritativeOrder,
        emailSent: emailResult.sent,
        emailSimulated: emailResult.simulated,
        redirectUrl: `${siteUrl}/checkout/exito?order=${encodeURIComponent(
          authoritativeOrder.order_number
        )}&method=bank_transfer`,
      });
    }

    // 4. Si el método es Mercado Pago Checkout Pro, creamos la Preferencia oficial con totales del servidor
    const mpAccessToken = process.env.MP_ACCESS_TOKEN;
    const isMpConfigured = Boolean(
      mpAccessToken &&
        !mpAccessToken.includes("tu-access-token") &&
        mpAccessToken.trim().length > 10
    );

    if (isMpConfigured && mpAccessToken) {
      const client = new MercadoPagoConfig({
        accessToken: mpAccessToken,
      });
      const preference = new Preference(client);

      const discountRatio =
        authoritativeOrder.discount_amount > 0 &&
        authoritativeOrder.subtotal > 0
          ? Math.max(
              0,
              (authoritativeOrder.subtotal -
                authoritativeOrder.discount_amount) /
                authoritativeOrder.subtotal
            )
          : 1;

      const mpItems = authoritativeOrder.items.map((item) => ({
        id: item.variant_id,
        title: `${item.product_name} (${item.variant_label})`,
        quantity: item.quantity,
        unit_price: Math.max(
          1,
          Math.round(Number(item.unit_price) * discountRatio * 100) / 100
        ),
        currency_id: "ARS",
      }));

      if (authoritativeOrder.shipping_cost > 0) {
        mpItems.push({
          id: "shipping-correo-argentino",
          title:
            authoritativeOrder.shipping_method === "correo_sucursal"
              ? "Envío Correo Argentino (Retiro en Sucursal)"
              : "Envío Correo Argentino (A Domicilio)",
          quantity: 1,
          unit_price: Number(authoritativeOrder.shipping_cost),
          currency_id: "ARS",
        });
      }

      const prefResponse = await preference.create({
        body: {
          items: mpItems,
          payer: {
            name: authoritativeOrder.customer_name,
            email: authoritativeOrder.customer_email,
            identification: {
              type: "DNI",
              number: authoritativeOrder.customer_dni,
            },
          },
          external_reference: authoritativeOrder.order_number,
          statement_descriptor: "MIRTA COSMETICA",
          back_urls: {
            success: `${siteUrl}/checkout/exito?order=${encodeURIComponent(
              authoritativeOrder.order_number
            )}&method=mercadopago&status=approved`,
            pending: `${siteUrl}/checkout/exito?order=${encodeURIComponent(
              authoritativeOrder.order_number
            )}&method=mercadopago&status=pending`,
            failure: `${siteUrl}/checkout?error=mp_rejected`,
          },
          auto_return: "approved",
          notification_url: `${siteUrl}/api/webhooks/mercadopago`,
        },
      });

      return NextResponse.json({
        ok: true,
        paymentMethod: "mercadopago",
        order: authoritativeOrder,
        preferenceId: prefResponse.id,
        initPoint: prefResponse.init_point,
        sandboxInitPoint: prefResponse.sandbox_init_point,
        redirectUrl: prefResponse.init_point || prefResponse.sandbox_init_point,
        emailSent: emailResult.sent,
      });
    }

    // Modo demostración local si aún no se cargó MP_ACCESS_TOKEN en .env.local
    return NextResponse.json({
      ok: true,
      paymentMethod: "mercadopago",
      order: authoritativeOrder,
      simulatedMp: true,
      emailSent: emailResult.sent,
      emailSimulated: emailResult.simulated,
      redirectUrl: `${siteUrl}/checkout/exito?order=${encodeURIComponent(
        authoritativeOrder.order_number
      )}&method=mercadopago&status=approved&demo=1`,
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "Error procesando el checkout con Mercado Pago",
      },
      { status: 500 }
    );
  }
}
