import { Card, Empty, MonthPicker, PageHeader, StatusBadge, Table, btnPrimary, btnSecondary, input, label } from "@/components/ui";
import { formatMoney } from "@/lib/billing";
import { formatDate, isMonth, monthLabel, monthRange, previousMonth, recentMonths } from "@/lib/month";
import { requireUser } from "@/lib/queries";
import type { Currency, ManualItem } from "@/lib/types";
import { addManualItemAction, deleteManualItemAction } from "./actions";

export default async function GastosPage({ searchParams }: PageProps<"/gastos">) {
  const { supabase, profile } = await requireUser();
  const { mes } = await searchParams;
  const month = isMonth(mes) ? mes : previousMonth();
  const { start, end } = monthRange(month);
  const [{ data: clients }, { data: items }] = await Promise.all([
    supabase.from("clients").select("id, name, currency").eq("active", true).order("name"),
    supabase.from("manual_items").select("*, clients(name, currency)").gte("item_date", start).lte("item_date", end).order("item_date"),
  ]);
  const list = (items ?? []) as (ManualItem & { clients: { name: string; currency: Currency } })[];

  return (
    <>
      <PageHeader
        title="Gastos y cargos manuales"
        subtitle="Gastos, cargos o servicios que no vienen en el Excel. Entran en la proforma del cliente del mes de su fecha, en la moneda del cliente."
        actions={<MonthPicker months={recentMonths()} value={month} labelFor={monthLabel} />}
      />
      <Card title="Agregar">
        {clients?.length ? (
          <form action={addManualItemAction} className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(170px,1fr))] items-end">
            <label className={label}>
              Cliente
              <select name="client_id" required className={input}>
                <option value="">Elegir…</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.currency})</option>)}
              </select>
            </label>
            <label className={label}>
              Tipo
              <select name="kind" className={input}>
                <option value="gasto">Gasto</option>
                <option value="cargo">Cargo</option>
                <option value="servicio">Servicio</option>
              </select>
            </label>
            <label className={label}>
              Fecha
              <input name="item_date" type="date" required defaultValue={end} className={input} />
            </label>
            <label className={`${label} col-span-full sm:col-span-2`}>
              Descripción
              <input name="description" required className={input} />
            </label>
            <label className={label}>
              Monto sin IVA
              <input name="amount" inputMode="decimal" required className={input} />
            </label>
            <button className={btnPrimary}>Agregar</button>
          </form>
        ) : (
          <Empty>Primero crea un cliente.</Empty>
        )}
      </Card>
      <Card title={`Registrados en ${monthLabel(month)}`}>
        {list.length ? (
          <Table>
            <thead>
              <tr>
                <th scope="col">Fecha</th>
                <th scope="col">Cliente</th>
                <th scope="col">Tipo</th>
                <th scope="col">Descripción</th>
                <th scope="col" className="text-right">Monto</th>
                <th scope="col">Estado</th>
                <th scope="col"><span className="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              {list.map((m) => (
                <tr key={m.id}>
                  <td>{formatDate(m.item_date)}</td>
                  <td>{m.clients.name}</td>
                  <td className="capitalize">{m.kind}</td>
                  <td>{m.description}</td>
                  <td className="text-right tabular-nums">{formatMoney(Number(m.amount), m.clients.currency)}</td>
                  <td><StatusBadge status={m.status} /></td>
                  <td>
                    {profile.role === "admin" && m.status === "pendiente" && (
                      <form action={deleteManualItemAction}>
                        <input type="hidden" name="id" value={m.id} />
                        <button className={btnSecondary}>Borrar</button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <Empty>No hay gastos ni cargos en este mes.</Empty>
        )}
      </Card>
    </>
  );
}
