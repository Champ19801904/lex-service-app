import Link from "next/link";
import { Card, Empty, LinkButton, MonthPicker, PageHeader, Stat, Table } from "@/components/ui";
import { formatHours, formatMoney } from "@/lib/billing";
import { isMonth, monthLabel, monthRange, previousMonth, recentMonths } from "@/lib/month";
import { clientBilling, pendingClientIds, requireUser } from "@/lib/queries";
import { MODE_LABEL } from "@/lib/types";

export default async function PanelPage({ searchParams }: PageProps<"/">) {
  const { supabase } = await requireUser();
  const { mes } = await searchParams;
  const month = isMonth(mes) ? mes : previousMonth();
  const { start, end } = monthRange(month);

  const [{ data: monthEntries }, { count: waitingPo }, { count: unassigned }, ids] = await Promise.all([
    supabase.from("time_entries").select("billable_minutes, staff, case_id").gte("work_date", start).lte("work_date", end).neq("status", "no_cobrable"),
    supabase.from("proformas").select("id", { count: "exact", head: true }).eq("status", "enviada"),
    supabase.from("cases").select("id", { count: "exact", head: true }).or("client_id.is.null,billing_mode.is.null"),
    pendingClientIds(supabase, month),
  ]);
  const billings = await Promise.all(ids.map((id) => clientBilling(supabase, id, month)));
  billings.sort((a, b) => a.client.name.localeCompare(b.client.name));

  const totalMinutes = (monthEntries ?? []).reduce((s, e) => s + e.billable_minutes, 0);
  const pendingBy = { GTQ: 0, USD: 0 };
  for (const b of billings) pendingBy[b.client.currency] += b.totals.subtotal;
  const alerts = billings.flatMap((b) => b.usage.filter((u) => u.percent >= 0.8).map((u) => ({ client: b.client, u })));

  return (
    <>
      <PageHeader
        title={`Panel de ${monthLabel(month)}`}
        subtitle="Lo pendiente por cobrar, las bolsas de horas y las proformas en curso."
        actions={
          <>
            <MonthPicker months={recentMonths()} value={month} labelFor={monthLabel} />
            <LinkButton href="/subir" className="self-end">Subir reporte</LinkButton>
          </>
        }
      />
      <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(210px,1fr))]">
        <Stat label="Horas registradas" value={`${formatHours(totalMinutes / 60)} h`} hint={`${new Set((monthEntries ?? []).map((e) => e.case_id)).size} casos · ${new Set((monthEntries ?? []).map((e) => e.staff)).size} abogados`} />
        <Stat label="Pendiente por facturar (sin IVA)" value={formatMoney(pendingBy.GTQ, "GTQ")} hint={formatMoney(pendingBy.USD, "USD")} />
        <Stat label="Proformas esperando orden de compra" value={waitingPo ?? 0} hint={<Link href="/proformas?estado=enviada" className="underline">Ver proformas</Link>} />
        <Stat label="Casos sin cliente o sin modalidad" value={unassigned ?? 0} hint={<Link href="/casos" className="underline">No se cobran hasta asignarlos</Link>} tone={unassigned ? "warn" : "default"} />
      </div>

      {alerts.length > 0 && (
        <Card title="Alertas de bolsas">
          <ul className="flex flex-col divide-y divide-line text-sm">
            {alerts.map(({ client, u }) => (
              <li key={client.id + u.label} className="py-3">
                {u.overHours > 0 ? <strong className="text-danger">Bolsa excedida. </strong> : <strong className="text-warn">Bolsa al {Math.round(u.percent * 100)}%. </strong>}
                {client.name} · {u.label}: {formatHours(u.usedHours)} h de {u.bagHours} h
                {u.overHours > 0 && <>; el excedente de {formatHours(u.overHours)} h se cobra aparte</>}.{" "}
                <Link href={`/clientes/${client.id}?mes=${month}`} className="text-brand underline">Ver ficha</Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card title="Pendiente por facturar por cliente">
        {billings.length ? (
          <Table>
            <thead>
              <tr>
                <th scope="col">Cliente</th>
                <th scope="col">Modalidad</th>
                <th scope="col" className="text-right">Horas</th>
                <th scope="col">Moneda</th>
                <th scope="col" className="text-right">Monto sin IVA</th>
                <th scope="col">Aviso</th>
              </tr>
            </thead>
            <tbody>
              {billings.map((b) => {
                const minutes = Object.values(b.minutesByCase).reduce((s, m) => s + m, 0);
                const modes = [...new Set(b.cases.filter((c) => (b.minutesByCase[c.id] ?? 0) > 0 || c.billing_mode === "bolsa_mensual").map((c) => (c.billing_mode ? MODE_LABEL[c.billing_mode] : "Sin modalidad")))];
                return (
                  <tr key={b.client.id}>
                    <td>
                      <Link href={`/clientes/${b.client.id}?mes=${month}`} className="text-brand font-semibold hover:underline">
                        {b.client.name}
                      </Link>
                    </td>
                    <td>{modes.join(" · ")}</td>
                    <td className="text-right tabular-nums">{formatHours(minutes / 60)}</td>
                    <td>{b.client.currency}</td>
                    <td className="text-right tabular-nums">{formatMoney(b.totals.subtotal, b.client.currency)}</td>
                    <td className="text-warn">{b.unconfigured.length ? `${b.unconfigured.length} casos sin modalidad` : ""}</td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        ) : (
          <Empty>No hay nada pendiente por facturar en {monthLabel(month)}.</Empty>
        )}
      </Card>
    </>
  );
}
