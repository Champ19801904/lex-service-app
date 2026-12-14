"use client";

import { useActionState } from "react";
import { changePassword } from "./actions";
import { btnPrimary, input, label } from "@/components/ui";

export function PasswordForm() {
  const [state, action, pending] = useActionState(changePassword, null);
  return (
    <form action={action} className="flex flex-col gap-4 max-w-sm">
      <label className={label}>
        Nueva contraseña
        <input name="password" type="password" autoComplete="new-password" required minLength={10} className={input} />
      </label>
      <label className={label}>
        Repite la contraseña
        <input name="confirm" type="password" autoComplete="new-password" required className={input} />
      </label>
      {state && "error" in state && <p className="text-sm text-red-800" role="alert">{state.error}</p>}
      {state && "ok" in state && <p className="text-sm text-brand-dark">Contraseña guardada.</p>}
      <button className={btnPrimary} disabled={pending}>Guardar contraseña</button>
    </form>
  );
}
