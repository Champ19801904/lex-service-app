import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Regreso desde un correo de Supabase. Acepta las dos formas:
 * ?token_hash=…&type=… (plantillas personalizadas) y ?code=… (recuperación iniciada desde la app).
 * Los correos por defecto llegan con la sesión en el fragmento (#access_token) y los atiende la página de login.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const supabase = await createClient();
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) return NextResponse.redirect(`${origin}/cuenta?definir=1`);
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}/cuenta?definir=1`);
  }
  return NextResponse.redirect(`${origin}/login?error=enlace`);
}
