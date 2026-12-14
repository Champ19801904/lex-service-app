import Link from "next/link";
import { Card, Empty, PageHeader, StatusBadge, Table } from "@/components/ui";
import { formatMoney } from "@/lib/billing";
import { monthLabel } from "@/lib/month";
import { requireUser } from "@/lib/queries";
import type { Proforma } from "@/lib/types";

const FILTERS = [
  { value: "", label: "Todas" },
  { value: "borrador", label: "Borrador" },
  { value: "enviada", label: "Esperando OC" },
  { value: "aprobada", label: "Por facturar" },
  { value: "facturada", label: "Facturadas" },
  { value: "anulada", label: "Anuladas" },
];

export default async function ProformasPage({ searchParams }: PageProps<"/proformas">) {
  const { supabase } = await requireUser();
  const { estado } = await searchParams;
  let q = supabase.from("proformas").select("*, clients(name)").order("created_at", { ascending: false }).limit(200);
  if (typeof estado === "string" && estado) q = q.eq("status", estado);
  const { data } = await q;
  const list = (data ?? []) as (Proforma & { clients: { name: string } })[];

  return (
    <>
      <PageHeader title="Proformas" subtitle="Para generar una proforma, entra a la ficha del cliente y elige el mes." />
      <nav aria-label="Filtrar por estado" className="flex flex-wrap gap-2">
        {FILTERS.map((f) => {
          const active = (estado ?? "") === f.value;
          return (
            <Link key={f.value} href={f.value ? `/proformas?estado=${f.value}` : "/proformas"} className={`min-h-11 px-4 inline-flex items-center rounded-full text-sm font-semibold border ${active ? "bg-brand text-white border-brand" : "bg-white border-line text-ink"}`}>
              {f.label}
            </Link>
          );
        })}
      </nav>
      <Card>
        {list.length ? (
          <Table>
            <thead>
              <tr>
                <th scope="col">Número</th>
                <th scope="col">Cliente</th>
                <th scope="col">Periodo</th>
                <th scope="col" className="text-right">Total</th>
                <th scope="col">Estado</th>
                <th scope="col">OC</th>
                <th scope="col">Factura ERP</th>
              </tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id}>
                  <td>
                    <Link href={`/proformas/${p.id}`} className="text-brand font-semibold hover:underline">
                      {p.number}
                    </Link>
                  </td>
                  <td>{p.clients.name}</td>
                  <td>{monthLabel(p.period.slice(0, 7))}</td>
                  <td className="text-right tabular-nums">{formatMoney(Number(p.total), p.currency)}</td>
                  <td><StatusBadge status={p.status} /></td>
                  <td>{p.po_number ?? "—"}</td>
                  <td>{p.invoice_number ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <Empty>No hay proformas con ese estado.</Empty>
        )}
      </Card>
    </>
  );
}
