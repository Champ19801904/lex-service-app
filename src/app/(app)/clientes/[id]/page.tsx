import { notFound } from "next/navigation";
import { Card, MonthPicker, Notice, PageHeader, Table, btnPrimary, btnSecondary, input, label } from "@/components/ui";
import { CaseForm } from "@/components/case-form";
import { ClientForm } from "@/components/client-form";
import { formatHours, formatMoney } from "@/lib/billing";
import { isMonth, monthLabel, previousMonth, recentMonths } from "@/lib/month";
import { clientBilling, requireUser } from "@/lib/queries";
import { caseName, MODE_LABEL } from "@/lib/types";
import { saveBagAction, updateClientAction } from "../actions";
import { createProformaAction } from "../../proformas/actions";

export default async function ClientePage({ params, searchParams }: PageProps<"/clientes/[id]">) {
  const { supabase } = await requireUser();
  const { id } = await params;
  const { mes } = await searchParams;
  const month = isMonth(mes) ? mes : previousMonth();
  const { data: exists } = await supabase.from("clients").select("id").eq("id", id).maybeSingle();
  if (!exists) notFound();

  const b = await clientBilling(supabase, id, month);
  const { client, cases, bags, usage, lines, totals, unconfigured, minutesByCase } = b;
  const over = usage.filter((u) => u.overHours > 0);
  const near = usage.filter((u) => u.overHours === 0 && u.percent >= 0.8);
  const sources = [...new Set(cases.map((c) => c.source_client).filter((s) => s !== client.name))];

  return (
    <>
      <PageHeader
        crumb="Clientes /"
        title={client.name}
        subtitle={sources.length ? `En el Excel también llega como: ${sources.join(", ")}` : undefined}
        actions={<MonthPicker months={recentMonths()} value={month} labelFor={monthLabel} />}
      />
      <div className="flex flex-wrap gap-6 items-start">
        <Card title="Datos y valores por defecto" className="flex-[1_1_360px]">
          <p className="text-[13px] text-muted">Las subfichas nuevas toman la tarifa por defecto.</p>
          <ClientForm client={client} action={updateClientAction} />
        </Card>

        <div className="flex-[2_1_560px] min-w-0 flex flex-col gap-4">
          {over.map((u) => (
            <Notice key={u.label} tone="warn">
              <strong>Bolsa excedida en {monthLabel(month)}.</strong> {u.label} usó {formatHours(u.usedHours)} h de {u.bagHours} h. El excedente de {formatHours(u.overHours)} h se cobra aparte.
            </Notice>
          ))}
          {near.map((u) => (
            <Notice key={u.label}>
              <strong>Bolsa al {Math.round(u.percent * 100)}%.</strong> {u.label} lleva {formatHours(u.usedHours)} h de {u.bagHours} h.
            </Notice>
          ))}
          {unconfigured.length > 0 && <Notice tone="warn">{unconfigured.length} casos con horas no tienen modalidad y no se cobran hasta definirla.</Notice>}

          <Card title={`Resumen por cobrar · ${monthLabel(month)}`}>
            {lines.length ? (
              <>
                <Table>
                  <thead>
                    <tr>
                      <th scope="col">Concepto</th>
                      <th scope="col" className="text-right">Monto</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lines.map((l, i) => (
                      <tr key={i}>
                        <td>{l.hours != null && l.rate != null ? `${l.description} × ${formatMoney(l.rate, client.currency)}` : l.description}</td>
                        <td className="text-right tabular-nums">{formatMoney(l.amount, client.currency)}</td>
                      </tr>
                    ))}
                    <tr>
                      <td>Subtotal</td>
                      <td className="text-right tabular-nums">{formatMoney(totals.subtotal, client.currency)}</td>
                    </tr>
                    {client.include_tax && (
                      <tr>
                        <td>IVA 12%</td>
                        <td className="text-right tabular-nums">{formatMoney(totals.tax, client.currency)}</td>
                      </tr>
                    )}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td>Total</td>
                      <td className="text-right tabular-nums text-brand">{formatMoney(totals.total, client.currency)}</td>
                    </tr>
                  </tfoot>
                </Table>
                <form action={createProformaAction} className="flex justify-end">
                  <input type="hidden" name="client_id" value={client.id} />
                  <input type="hidden" name="month" value={month} />
                  <button className={btnPrimary}>Generar proforma de {monthLabel(month)}</button>
                </form>
              </>
            ) : (
              <p className="text-sm text-muted">No hay nada pendiente por cobrar en {monthLabel(month)}.</p>
            )}
          </Card>

          <Card title="Subfichas de casos">
            {cases.length === 0 && <p className="text-sm text-muted">Este cliente aún no tiene casos. Se asignan desde &quot;Casos por asignar&quot; después de subir un reporte.</p>}
            <div className="flex flex-col divide-y divide-line">
              {cases.map((c) => (
                <div key={c.id} className="py-4 flex flex-col gap-3">
                  <div className="flex flex-wrap justify-between gap-2">
                    <div>
                      <div className="font-semibold">{caseName(c)}</div>
                      <div className="text-xs text-muted">
                        En el Excel: {c.source_client} · {c.source_case}
                      </div>
                    </div>
                    <div className="text-sm text-right">
                      <div className={c.billing_mode ? "" : "text-warn font-semibold"}>{c.billing_mode ? MODE_LABEL[c.billing_mode] : "Sin modalidad"}</div>
                      <div className="text-muted">{formatHours((minutesByCase[c.id] ?? 0) / 60)} h pendientes en el mes</div>
                    </div>
                  </div>
                  <details>
                    <summary className="cursor-pointer text-sm text-brand font-semibold min-h-11 flex items-center">Editar subficha</summary>
                    <div className="pt-2">
                      <CaseForm kase={c} bags={bags} back={`/clientes/${client.id}?mes=${month}`} fixedClient={client} />
                    </div>
                  </details>
                </div>
              ))}
            </div>
          </Card>

          <Card title="Bolsas compartidas">
            <p className="text-[13px] text-muted">Una bolsa compartida suma las horas de varios casos del cliente. Asigna los casos a la bolsa desde su subficha (modalidad &quot;Bolsa compartida&quot;).</p>
            {bags.map((bag) => (
              <form key={bag.id} action={saveBagAction} className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(150px,1fr))] items-end border-t border-line pt-3">
                <input type="hidden" name="id" value={bag.id} />
                <input type="hidden" name="client_id" value={client.id} />
                <label className={label}>Nombre<input name="name" defaultValue={bag.name} className={input} /></label>
                <label className={label}>Horas al mes<input name="monthly_hours" inputMode="decimal" defaultValue={bag.monthly_hours} className={input} /></label>
                <label className={label}>Fee mensual<input name="monthly_fee" inputMode="decimal" defaultValue={bag.monthly_fee} className={input} /></label>
                <label className={label}>Tarifa excedente<input name="overage_rate" inputMode="decimal" defaultValue={bag.overage_rate} className={input} /></label>
                <button className={btnSecondary}>Guardar</button>
              </form>
            ))}
            <details>
              <summary className="cursor-pointer text-sm text-brand font-semibold min-h-11 flex items-center">Agregar bolsa compartida</summary>
              <form action={saveBagAction} className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(150px,1fr))] items-end pt-2">
                <input type="hidden" name="client_id" value={client.id} />
                <label className={label}>Nombre<input name="name" required className={input} /></label>
                <label className={label}>Horas al mes<input name="monthly_hours" inputMode="decimal" required className={input} /></label>
                <label className={label}>Fee mensual<input name="monthly_fee" inputMode="decimal" required className={input} /></label>
                <label className={label}>Tarifa excedente<input name="overage_rate" inputMode="decimal" required defaultValue={client.default_rate} className={input} /></label>
                <button className={btnPrimary}>Agregar</button>
              </form>
            </details>
          </Card>
        </div>
      </div>
    </>
  );
}
