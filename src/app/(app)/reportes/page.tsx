import { Card, Empty, PageHeader, Table, btnPrimary, btnSecondary, input, label } from "@/components/ui";
import { formatMoney } from "@/lib/billing";
import { formatDate, monthLabel, recentMonths } from "@/lib/month";
import { requireUser } from "@/lib/queries";
import { GROUP_LABEL, hoursReport, proformaReport, reportParams } from "@/lib/report";
import type { Currency } from "@/lib/types";

export default async function ReportesPage({ searchParams }: PageProps<"/reportes">) {
  const { supabase } = await requireUser();
  const p = reportParams(await searchParams);
  const [{ data: clients }, hours, pf] = await Promise.all([supabase.from("clients").select("id, name").order("name"), hoursReport(supabase, p), proformaReport(supabase, p)]);
  const qs = new URLSearchParams({ desde: p.desde, hasta: p.hasta, por: p.por, ...(p.cliente ? { cliente: p.cliente } : {}) }).toString();
  const months = recentMonths(24);

  return (
    <>
      <PageHeader title="Reportes" subtitle="Horas por cliente, caso, abogado o mes, y el estado de lo cobrado. Sirve también para enviar a Lex Service cómo se está cobrando." />
      <form method="get" className="flex flex-wrap gap-3 items-end">
        <label className={label}>Desde<select name="desde" defaultValue={p.desde} className={input}>{months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}</select></label>
        <label className={label}>Hasta<select name="hasta" defaultValue={p.hasta} className={input}>{months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}</select></label>
        <label className={label}>Agrupar por<select name="por" defaultValue={p.por} className={input}>{Object.entries(GROUP_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className={label}>Cliente<select name="cliente" defaultValue={p.cliente} className={input}><option value="">Todos</option>{(clients ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <button className={btnSecondary}>Ver</button>
        <a href={`/reportes/excel?${qs}`} className={btnPrimary}>Exportar a Excel</a>
      </form>

      <Card title={`Horas del ${formatDate(hours.start)} al ${formatDate(hours.end)} · ${hours.total.toFixed(2)} h`}>
        {hours.rows.length ? (
          <Table>
            <thead>
              <tr>
                <th scope="col">{GROUP_LABEL[p.por]}</th>
                <th scope="col" className="text-right">Registros</th>
                <th scope="col" className="text-right">Horas</th>
                <th scope="col" className="text-right">Pendientes</th>
                <th scope="col" className="text-right">Facturadas</th>
              </tr>
            </thead>
            <tbody>
              {hours.rows.map((r) => (
                <tr key={r.key}>
                  <td>
                    <div className="font-semibold">{p.por === "mes" ? monthLabel(r.label) : r.label}</div>
                    {r.sub && <div className="text-xs text-muted">{r.sub}</div>}
                  </td>
                  <td className="text-right tabular-nums">{r.count}</td>
                  <td className="text-right tabular-nums">{r.hours.toFixed(2)}</td>
                  <td className="text-right tabular-nums">{r.pendingHours.toFixed(2)}</td>
                  <td className="text-right tabular-nums">{r.billedHours.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>Total</td>
                <td className="text-right">{hours.rows.reduce((s, r) => s + r.count, 0)}</td>
                <td className="text-right">{hours.total.toFixed(2)}</td>
                <td className="text-right">{hours.rows.reduce((s, r) => s + r.pendingHours, 0).toFixed(2)}</td>
                <td className="text-right">{hours.rows.reduce((s, r) => s + r.billedHours, 0).toFixed(2)}</td>
              </tr>
            </tfoot>
          </Table>
        ) : (
          <Empty>No hay horas en ese periodo.</Empty>
        )}
      </Card>

      <Card title="Montos en proformas por estado (sin IVA)">
        {pf.length ? (
          <Table>
            <thead>
              <tr>
                <th scope="col">Cliente</th>
                <th scope="col" className="text-right">Borrador</th>
                <th scope="col" className="text-right">Esperando OC</th>
                <th scope="col" className="text-right">Por facturar</th>
                <th scope="col" className="text-right">Facturado</th>
              </tr>
            </thead>
            <tbody>
              {pf.map((r) => {
                const m = (n: number) => formatMoney(n, r.currency as Currency);
                return (
                  <tr key={r.client + r.currency}>
                    <td>{r.client}</td>
                    <td className="text-right tabular-nums">{m(r.borrador)}</td>
                    <td className="text-right tabular-nums">{m(r.enviada)}</td>
                    <td className="text-right tabular-nums">{m(r.aprobada)}</td>
                    <td className="text-right tabular-nums">{m(r.facturada)}</td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        ) : (
          <Empty>No hay proformas en ese periodo.</Empty>
        )}
      </Card>
    </>
  );
}
