"use client";

import { useActionState } from "react";
import { requestPasswordReset } from "./actions";
import { btnSecondary, input, label } from "@/components/ui";

export function ResetForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, null);
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-brand font-semibold min-h-11 flex items-center">¿Olvidaste tu contraseña?</summary>
      <form action={action} className="flex flex-col gap-3 pt-2">
        <label className={label}>
          Correo
          <input name="email" type="email" required className={input} />
        </label>
        {state && "error" in state && <p className="text-red-800">{state.error}</p>}
        {state && "ok" in state && <p className="text-brand-dark">{state.ok}</p>}
        <button className={btnSecondary} disabled={pending}>Enviar enlace</button>
      </form>
    </details>
  );
}
