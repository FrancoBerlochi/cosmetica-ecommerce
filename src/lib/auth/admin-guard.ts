import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Valida que el request provenga de un usuario autenticado con rol 'admin'
 * cuando Supabase está configurado. En modo local/demo sin .env.local permite
 * operar para pruebas locales.
 */
export async function requireAdminApi(): Promise<
  { authorized: true; userId?: string } | { authorized: false; response: NextResponse }
> {
  if (!isSupabaseConfigured()) {
    return { authorized: true };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      authorized: false,
      response: NextResponse.json(
        { ok: false, error: "No autenticado" },
        { status: 401 }
      ),
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "admin") {
    return {
      authorized: false,
      response: NextResponse.json(
        { ok: false, error: "Acceso restringido a administradores" },
        { status: 403 }
      ),
    };
  }

  return { authorized: true, userId: user.id };
}
