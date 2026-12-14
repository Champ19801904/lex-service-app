import { Card, Empty, PageHeader, StatusBadge, Table, btnSecondary, input, label } from "@/components/ui";
import { formatDate, isMonth, monthLabel, monthRange, previousMonth, recentMonths } from "@/lib/month";
import { requireUser } from "@/lib/queries";
import { caseName, type Case, type TimeEntry } from "@/lib/types";
import { adjustEntryAction } from "./actions";

const hm = (min: number) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")}`;

export default async function RegistrosPage({ searchParams }: PageProps<"/registros">) {
  const { supabase } = await requireUser();
  const sp = await searchParams;
  const month = isMonth(sp.mes) ? sp.mes : previousMonth();
  const { start, end } = monthRange(month);
  const clientId = typeof sp.cliente === "string" ? sp.cliente : "";
  const status = typeof sp.estado === "string" ? sp.estado : "";
  const staff = typeof sp.abogado === "string" ? sp.abogado : "";

  const { data: clients } = await supabase.from("clients").select("id, name").order("name");
  let q = supabase.from("time_entries").select("*, cases!inner(*, clients(name))").gte("work_date", start).lte("work_date", end).order("work_date").limit(1000);
  if (clientId) q = q.eq("cases.client_id", clientId);
  if (status) q = q.eq("status", status);
  if (staff) q = q.eq("staff", staff);
  const { data } = await q;
  const entries = (data ?? []) as (TimeEntry & { cases: Case & { clients: { name: string } | null } })[];
  const { data: staffRows } = await supabase.from("time_entries").select("staff").gte("work_date", start).lte("work_date", end);
  const staffList = [...new Set((staffRows ?? []).map((r) => r.staff))].sort();
  const total = entries.filter((e) => e.status !== "no_cobrable").reduce((s, e) => s + e.billable_minutes, 0);

  return (
    <>
      <PageHeader title="Registros de tiempo" subtitle="Cada registro pasa por: pendiente, en proforma, aprobado con OC y facturado. Puedes ajustar el tiempo o marcar como no cobrable, dejando el motivo." />
      <form method="get" className="flex flex-wrap gap-3 items-end">
        <label className={label}>
          Mes
          <select name="mes" defaultValue={month} className={input}>
            {recentMonths().map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
          </select>
        </label>
        <label className={label}>
          Cliente
          <select name="cliente" defaultValue={clientId} className={input}>
            <option value="">Todos</option>
            {(clients ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label className={label}>
          Abogado
          <select name="abogado" defaultValue={staff} className={input}>
            <option value="">Todos</option>
            {staffList.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <label className={label}>
          Estado
          <select name="estado" defaultValue={status} className={input}>
            <option value="">Todos</option>
            <option value="pendiente">Pendiente</option>
            <option value="en_proforma">En proforma</option>
            <option value="aprobado">Aprobado con OC</option>
            <option value="facturado">Facturado</option>
            <option value="no_cobrable">No cobrable</option>
          </select>
        </label>
        <button className={btnSecondary}>Filtrar</button>
      </form>
      <Card title={`${entries.length} registros · ${(total / 60).toFixed(2)} h cobrables`}>
        {entries.length ? (
          <Table>
            <thead>
              <tr>
                <th scope="col">Fecha</th>
                <th scope="col">Cliente / caso</th>
                <th scope="col">Abogado</th>
                <th scope="col">Nota</th>
                <th scope="col" className="text-right">Tiempo</th>
                <th scope="col" className="text-right">Horas</th>
                <th scope="col">Estado</th>
                <th scope="col">Ajuste</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((e) => (
                <tr key={e.id}>
                  <td className="whitespace-nowrap">{formatDate(e.work_date)}</td>
                  <td className="min-w-48">
                    <div className="font-semibold">{e.cases.clients?.name ?? <span className="text-warn">Sin cliente</span>}</div>
                    <div className="text-xs text-muted">{caseName(e.cases)}</div>
                  </td>
                  <td className="whitespace-nowrap">{e.staff}</td>
                  <td className="min-w-64 max-w-md"><span className="line-clamp-3" title={e.note}>{e.note}</span></td>
                  <td className="text-right tabular-nums">
                    {hm(e.billable_minutes)}
                    {e.billable_minutes !== e.minutes && <div className="text-xs text-muted line-through">{hm(e.minutes)}</div>}
                  </td>
                  <td className="text-right tabular-nums">{(e.billable_minutes / 60).toFixed(2)}</td>
                  <td><StatusBadge status={e.status} />{e.adjust_reason && <div className="text-xs text-muted mt-1">{e.adjust_reason}</div>}</td>
                  <td className="min-w-56">
                    {(e.status === "pendiente" || e.status === "no_cobrable") && (
                      <details>
                        <summary className="cursor-pointer text-brand font-semibold">Ajustar</summary>
                        <form action={adjustEntryAction} className="flex flex-col gap-2 pt-2">
                          <input type="hidden" name="id" value={e.id} />
                          <div className="flex gap-2">
                            <input name="hours" type="number" min={0} defaultValue={Math.floor(e.billable_minutes / 60)} aria-label="Horas" className={`${input} w-20`} />
                            <input name="mins" type="number" min={0} max={59} defaultValue={e.billable_minutes % 60} aria-label="Minutos" className={`${input} w-20`} />
                          </div>
                          <input name="reason" placeholder="Motivo" defaultValue={e.adjust_reason ?? ""} className={input} />
                          <div className="flex flex-wrap gap-2">
                            <button name="action" value="ajustar" className={btnSecondary}>Guardar tiempo</button>
                            {e.status === "pendiente" ? (
                              <button name="action" value="no_cobrable" className={btnSecondary}>No cobrable</button>
                            ) : (
                              <button name="action" value="restaurar" className={btnSecondary}>Restaurar</button>
                            )}
                          </div>
                        </form>
                      </details>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <Empty>No hay registros con esos filtros.</Empty>
        )}
      </Card>
    </>
  );
}
