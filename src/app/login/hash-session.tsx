"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

/**
 * Los correos por defecto de Supabase (invitación y recuperación) regresan a la app con la
 * sesión en el fragmento de la URL (#access_token=…). Aquí se guarda esa sesión y se manda
 * a la persona a definir su contraseña.
 */
export function HashSession() {
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    async function run() {
      await Promise.resolve();
      const hash = new URLSearchParams(window.location.hash.slice(1));
      if (hash.get("error_description")) {
        setMessage("El enlace ya no es válido o ya se usó. Pide al administrador que te envíe uno nuevo.");
        history.replaceState(null, "", window.location.pathname);
        return;
      }
      const access_token = hash.get("access_token");
      const refresh_token = hash.get("refresh_token");
      if (!access_token || !refresh_token) return;
      const type = hash.get("type");
      setMessage("Entrando…");
      const { error } = await createClient().auth.setSession({ access_token, refresh_token });
      if (error) {
        setMessage("No se pudo validar el enlace. Pide uno nuevo al administrador.");
        history.replaceState(null, "", window.location.pathname);
        return;
      }
      window.location.replace(type === "invite" || type === "recovery" ? "/cuenta?definir=1" : "/");
    }
    run();
  }, []);

  return message ? <p className="text-sm text-muted" role="status">{message}</p> : null;
}
