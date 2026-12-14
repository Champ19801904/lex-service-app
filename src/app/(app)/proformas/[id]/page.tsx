import { notFound } from "next/navigation";
import { Notice, PageHeader, StatusBadge, btnDanger, btnPrimary, btnSecondary, input } from "@/components/ui";
import { PrintButton } from "@/components/print-button";
import { formatMoney } from "@/lib/billing";
import { formatDate, monthLabel } from "@/lib/month";
import { requireUser } from "@/lib/queries";
import { caseName, type Case, type Client, type ManualItem, type Proforma, type TimeEntry } from "@/lib/types";
import { updateProformaStatus } from "../actions";

const STEPS = [
  { key: "borrador", label: "1. Borrador" },
  { key: "enviada", label: "2. Enviada al cliente" },
  { key: "aprobada", label: "3. Aprobada con OC" },
  { key: "facturada", label: "4. Facturada en el ERP" },
];

export default async function ProformaPage({ params, searchParams }: PageProps<"/proformas/[id]">) {
  const { supabase } = await requireUser();
  const { id } = await params;
  const { aviso } = await searchParams;
  const { data } = await supabase.from("proformas").select("*, clients(*)").eq("id", id).maybeSingle();
  if (!data) notFound();
  const pf = data as Proforma & { clients: Client };
  const client = pf.clients;

  const [{ data: lines }, { data: entries }, { data: manual }] = await Promise.all([
    supabase.from("proforma_lines").select("*").eq("proforma_id", id).order("position"),
    supabase.from("time_entries").select("*, cases(*)").eq("proforma_id", id).order("work_date"),
    supabase.from("manual_items").select("*").eq("proforma_id", id).order("item_date"),
  ]);
  const byCase = new Map<string, { kase: Case; entries: TimeEntry[] }>();
  for (const e of (entries ?? []) as (TimeEntry & { cases: Case })[]) {
    const g = byCase.get(e.case_id) ?? { kase: e.cases, entries: [] };
    g.entries.push(e);
    byCase.set(e.case_id, g);
  }
  const stepIndex = STEPS.findIndex((s) => s.key === pf.status);
  const money = (n: number) => formatMoney(Number(n), pf.currency);

  return (
    <>
      <PageHeader
        crumb="Proformas /"
        title={`Proforma ${pf.number} · ${client.name}`}
        actions={
          <>
            <PrintButton />
            <a href={`/proformas/${pf.id}/excel`} className={btnSecondary}>Exportar a Excel</a>
          </>
        }
      />
      {aviso === "existe" && <Notice tone="warn">Ya existe esta proforma para ese mes. Si quieres regenerarla con datos nuevos, anúlala primero y vuelve a generarla desde la ficha del cliente.</Notice>}

      {pf.status === "anulada" ? (
        <Notice tone="error">Proforma anulada. Sus registros volvieron a quedar pendientes.</Notice>
      ) : (
        <ol aria-label="Estado de la proforma" className="no-print flex flex-wrap gap-2">
          {STEPS.map((s, i) => (
            <li key={s.key} className={`flex-[1_1_150px] rounded-lg px-3.5 py-3 text-[13px] flex flex-col gap-1 ${i === stepIndex ? "bg-brand text-white" : i < stepIndex ? "bg-brand-soft text-brand-dark" : "bg-slate-100 text-slate-700"}`}>
              <strong>{s.label}</strong>
              <span>
                {s.key === "borrador" && formatDate(pf.created_at)}
                {s.key === "enviada" && (pf.sent_at ? formatDate(pf.sent_at) : "—")}
                {s.key === "aprobada" && (pf.po_number ? `OC ${pf.po_number}` : "OC pendiente")}
                {s.key === "facturada" && (pf.invoice_number ? `Factura ${pf.invoice_number}` : "Factura pendiente")}
              </span>
            </li>
          ))}
        </ol>
      )}

      {pf.status !== "anulada" && pf.status !== "facturada" && (
        <div className="no-print flex flex-wrap gap-3 items-end">
          {pf.status === "borrador" && (
            <form action={updateProformaStatus}>
              <input type="hidden" name="id" value={pf.id} />
              <input type="hidden" name="to" value="enviada" />
              <button className={btnPrimary}>Marcar como enviada</button>
            </form>
          )}
          {(pf.status === "borrador" || pf.status === "enviada") && (
            <form action={updateProformaStatus} className="flex gap-2 items-end">
              <input type="hidden" name="id" value={pf.id} />
              <input type="hidden" name="to" value="aprobada" />
              <input name="po_number" required placeholder="No. de orden de compra" aria-label="Número de orden de compra" className={`${input} w-56`} />
              <button className={pf.status === "enviada" ? btnPrimary : btnSecondary}>Registrar OC</button>
            </form>
          )}
          {(pf.status === "aprobada" || pf.status === "enviada") && (
            <form action={updateProformaStatus} className="flex gap-2 items-end">
              <input type="hidden" name="id" value={pf.id} />
              <input type="hidden" name="to" value="facturada" />
              <input name="invoice_number" required placeholder="No. de factura del ERP" aria-label="Número de factura del ERP" className={`${input} w-56`} />
              <button className={pf.status === "aprobada" ? btnPrimary : btnSecondary}>Marcar facturada</button>
            </form>
          )}
          <form action={updateProformaStatus} className="ml-auto">
            <input type="hidden" name="id" value={pf.id} />
            <input type="hidden" name="to" value="anulada" />
            <button className={btnDanger}>Anular</button>
          </form>
        </div>
      )}

      <article className="bg-white border border-line rounded-xl p-6 sm:p-10 flex flex-col gap-6 max-w-[1000px] w-full print:border-0 print:p-0">
        <header className="flex flex-wrap justify-between gap-4 border-b-2 border-nav pb-5">
          <div>
            <div className="font-display text-2xl font-bold">{process.env.NEXT_PUBLIC_FIRM_NAME ?? "Lex Service"}</div>
            {process.env.NEXT_PUBLIC_FIRM_DETAILS && <div className="text-[13px] text-muted mt-1">{process.env.NEXT_PUBLIC_FIRM_DETAILS}</div>}
          </div>
          <div className="text-right text-sm">
            <div className="text-lg font-bold">PROFORMA</div>
            <div>{pf.number}</div>
            <div className="text-muted">
              Periodo: {monthLabel(pf.period.slice(0, 7))} · Moneda: {pf.currency}
            </div>
            <div className="no-print mt-1"><StatusBadge status={pf.status} /></div>
          </div>
        </header>
        <div className="text-sm">
          <span className="text-muted">Cliente:</span> <strong>{client.legal_name || client.name}</strong>
          {client.tax_id && <> · NIT {client.tax_id}</>}
          {pf.po_number && <> · OC {pf.po_number}</>}
        </div>

        {[...byCase.values()].map(({ kase, entries }) => {
          const total = entries.reduce((s, e) => s + e.billable_minutes, 0) / 60;
          return (
            <section key={kase.id} className="flex flex-col gap-2 break-inside-avoid-page">
              <h2 className="text-[15px] font-semibold">{caseName(kase)}</h2>
              <table className="w-full text-sm border-separate border-spacing-0 [&_th]:text-left [&_th]:text-xs [&_th]:text-muted [&_th]:bg-slate-50 [&_th]:px-3 [&_th]:py-2.5 [&_td]:px-3 [&_td]:py-2.5 [&_td]:border-b [&_td]:border-line [&_td]:align-top">
                <thead>
                  <tr>
                    <th scope="col" className="w-[12%]">Fecha</th>
                    <th scope="col" className="w-[18%]">Abogado</th>
                    <th scope="col" className="w-[56%]">Descripción</th>
                    <th scope="col" className="w-[14%] !text-right">Horas</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((e) => (
                    <tr key={e.id}>
                      <td>{formatDate(e.work_date)}</td>
                      <td>{e.staff}</td>
                      <td className="whitespace-pre-line">{e.note}</td>
                      <td className="text-right tabular-nums">{(e.billable_minutes / 60).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td className="font-bold">Total</td>
                    <td />
                    <td />
                    <td className="text-right font-bold tabular-nums">{total.toFixed(2)}</td>
                  </tr>
                </tfoot>
              </table>
            </section>
          );
        })}

        {(manual ?? []).length > 0 && (
          <section className="flex flex-col gap-2">
            <h2 className="text-[15px] font-semibold">Gastos y cargos</h2>
            <ul className="text-sm divide-y divide-line">
              {(manual as ManualItem[]).map((m) => (
                <li key={m.id} className="flex justify-between py-2">
                  <span>
                    {formatDate(m.item_date)} · {m.description}
                  </span>
                  <span className="tabular-nums">{money(m.amount)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="self-end w-full max-w-md">
          <table className="w-full text-sm [&_td]:px-3 [&_td]:py-2.5 [&_td]:border-b [&_td]:border-line">
            <tbody>
              {(lines ?? []).map((l) => (
                <tr key={l.id}>
                  <td>{l.rate != null && l.hours != null ? `${l.description} × ${money(l.rate)}` : l.description}</td>
                  <td className="text-right tabular-nums whitespace-nowrap">{money(l.amount)}</td>
                </tr>
              ))}
              <tr>
                <td>Subtotal</td>
                <td className="text-right tabular-nums">{money(pf.subtotal)}</td>
              </tr>
              {pf.include_tax && (
                <tr>
                  <td>IVA 12%</td>
                  <td className="text-right tabular-nums">{money(pf.tax)}</td>
                </tr>
              )}
              <tr>
                <td className="font-bold !border-b-0">Total</td>
                <td className="text-right font-bold text-brand tabular-nums !border-b-0">{money(pf.total)}</td>
              </tr>
            </tbody>
          </table>
        </section>
        <p className="text-xs text-muted">Horas calculadas sin redondeo (minutos ÷ 60). El detalle se muestra con 2 decimales y los montos usan el valor exacto.</p>
      </article>
    </>
  );
}
