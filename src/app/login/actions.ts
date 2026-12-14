"use server";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function signIn(_: unknown, formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(formData.get("email") ?? "").trim(),
    password: String(formData.get("password") ?? ""),
  });
  if (error) return { error: "Correo o contraseña incorrectos." };
  redirect("/");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function requestPasswordReset(_: unknown, formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  if (!email) return { error: "Escribe tu correo." };
  const h = await headers();
  const origin = h.get("origin") ?? `https://${h.get("host")}`;
  // Flujo "implicit": el enlace trae la sesión en la URL y funciona aunque se abra en otro
  // navegador (por ejemplo, el navegador interno de Gmail). Con PKCE solo funcionaría en el
  // mismo navegador donde se pidió.
  const supabase = createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false },
  });
  await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/login` });
  // Misma respuesta exista o no el correo, para no revelar quién tiene cuenta.
  return { ok: "Si el correo tiene acceso, te llegará un enlace para definir una nueva contraseña." };
}
