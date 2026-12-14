"use client";

import { useActionState } from "react";
import { signIn } from "./actions";
import { btnPrimary, input, label } from "@/components/ui";

export function LoginForm() {
  const [state, action, pending] = useActionState(signIn, null);
  return (
    <form action={action} className="flex flex-col gap-4">
      <label className={label}>
        Correo
        <input name="email" type="email" autoComplete="email" required className={input} />
      </label>
      <label className={label}>
        Contraseña
        <input name="password" type="password" autoComplete="current-password" required className={input} />
      </label>
      {state?.error && <p className="text-sm text-red-800" role="alert">{state.error}</p>}
      <button className={btnPrimary} disabled={pending}>
        {pending ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
