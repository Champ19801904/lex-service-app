import { btnPrimary, input, label } from "@/components/ui";
import type { Client } from "@/lib/types";

export function ClientForm({ client, action, defaultName, assignCase }: { client?: Client; action: (f: FormData) => Promise<void>; defaultName?: string; assignCase?: string }) {
  return (
    <form action={action} className="flex flex-col gap-4">
      {client && <input type="hidden" name="id" value={client.id} />}
      {assignCase && <input type="hidden" name="assign_case" value={assignCase} />}
      <label className={label}>
        Nombre del cliente
        <input name="name" required defaultValue={client?.name ?? defaultName ?? ""} className={input} />
      </label>
      <label className={label}>
        Razón social para la proforma
        <input name="legal_name" defaultValue={client?.legal_name ?? ""} className={input} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className={label}>
          NIT o identificación
          <input name="tax_id" defaultValue={client?.tax_id ?? ""} className={input} />
        </label>
        <label className={label}>
          Correo de contacto
          <input name="contact_email" type="email" defaultValue={client?.contact_email ?? ""} className={input} />
        </label>
      </div>
      <fieldset className="flex flex-col gap-1.5">
        <legend className="text-[13px] font-medium text-muted mb-1.5">Moneda de cobro</legend>
        <div className="flex gap-2.5">
          {(["GTQ", "USD"] as const).map((c) => (
            <label key={c} className="flex-1 flex items-center gap-2 min-h-11 px-3 border border-slate-300 rounded-lg text-sm has-[:checked]:border-2 has-[:checked]:border-brand has-[:checked]:font-semibold">
              <input type="radio" name="currency" value={c} defaultChecked={(client?.currency ?? "GTQ") === c} />
              {c === "GTQ" ? "Quetzales (Q)" : "Dólares ($)"}
            </label>
          ))}
        </div>
      </fieldset>
      <label className={label}>
        Tarifa por hora por defecto
        <input name="default_rate" inputMode="decimal" defaultValue={client?.default_rate ?? ""} className={input} />
      </label>
      <label className="flex items-center gap-2.5 min-h-11 text-sm">
        <input type="checkbox" name="include_tax" defaultChecked={client?.include_tax ?? true} className="size-5" />
        Proformas con impuesto (IVA 12%)
      </label>
      <label className="flex items-center gap-2.5 min-h-11 text-sm">
        <input type="checkbox" name="requires_proforma" defaultChecked={client?.requires_proforma ?? true} className="size-5" />
        Pide proforma y orden de compra antes de facturar
      </label>
      <label className={label}>
        Notas
        <textarea name="notes" rows={3} defaultValue={client?.notes ?? ""} className={`${input} py-2`} />
      </label>
      <button className={btnPrimary}>{client ? "Guardar cambios" : "Crear cliente"}</button>
    </form>
  );
}
