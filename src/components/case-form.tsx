import { input, label, btnPrimary } from "@/components/ui";
import type { Case, Client, ClientBag } from "@/lib/types";
import { saveCaseAction } from "@/app/(app)/clientes/actions";

/** Subficha de un caso: cliente final, modalidad y tarifa. */
export function CaseForm({ kase, clients, bags, back, fixedClient }: { kase: Case; clients?: Pick<Client, "id" | "name">[]; bags: ClientBag[]; back: string; fixedClient?: Client }) {
  return (
    <form action={saveCaseAction} className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(170px,1fr))] items-end">
      <input type="hidden" name="id" value={kase.id} />
      <input type="hidden" name="back" value={back} />
      {fixedClient ? (
        <input type="hidden" name="client_id" value={fixedClient.id} />
      ) : (
        <label className={label}>
          Cliente final
          <select name="client_id" defaultValue={kase.client_id ?? ""} className={input} required>
            <option value="">Elegir…</option>
            {clients?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className={label}>
        Nombre en la proforma
        <input name="display_name" defaultValue={kase.display_name ?? ""} placeholder={kase.source_case} className={input} />
      </label>
      <label className={label}>
        Modalidad
        <select name="billing_mode" defaultValue={kase.billing_mode ?? ""} className={input} required>
          <option value="">Elegir…</option>
          <option value="hora">Por hora</option>
          <option value="bolsa_mensual">Bolsa mensual (fee fijo)</option>
          <option value="bolsa_compartida">Bolsa compartida del cliente</option>
        </select>
      </label>
      <label className={label}>
        Tarifa por hora
        <input name="rate" inputMode="decimal" defaultValue={kase.rate ?? fixedClient?.default_rate ?? ""} className={input} />
      </label>
      <label className={label}>
        Fee mensual (bolsa)
        <input name="monthly_fee" inputMode="decimal" defaultValue={kase.monthly_fee ?? ""} className={input} />
      </label>
      <label className={label}>
        Horas de la bolsa
        <input name="bag_hours" inputMode="decimal" defaultValue={kase.bag_hours ?? ""} className={input} />
      </label>
      {bags.length > 0 && (
        <label className={label}>
          Bolsa compartida
          <select name="bag_id" defaultValue={kase.bag_id ?? ""} className={input}>
            <option value="">—</option>
            {bags.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <button className={btnPrimary}>Guardar</button>
    </form>
  );
}
