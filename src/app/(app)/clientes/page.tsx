import Link from "next/link";
import { Card, Empty, LinkButton, PageHeader, Table } from "@/components/ui";
import { formatMoney } from "@/lib/billing";
import { requireUser } from "@/lib/queries";
import type { Client } from "@/lib/types";

export default async function ClientesPage() {
  const { supabase } = await requireUser();
  const [{ data: clients }, { data: cases }] = await Promise.all([
    supabase.from("clients").select("*").order("name"),
    supabase.from("cases").select("client_id, billing_mode").not("client_id", "is", null),
  ]);
  const count = (id: string) => (cases ?? []).filter((c) => c.client_id === id).length;
  const unset = (id: string) => (cases ?? []).filter((c) => c.client_id === id && !c.billing_mode).length;

  return (
    <>
      <PageHeader title="Clientes" subtitle="El cliente final al que se le cobra. Cada uno tiene sus subfichas de casos." actions={<LinkButton href="/clientes/nuevo">Nuevo cliente</LinkButton>} />
      <Card>
        {clients?.length ? (
          <Table>
            <thead>
              <tr>
                <th scope="col">Cliente</th>
                <th scope="col">Moneda</th>
                <th scope="col" className="text-right">Tarifa por defecto</th>
                <th scope="col">IVA</th>
                <th scope="col" className="text-right">Casos</th>
              </tr>
            </thead>
            <tbody>
              {(clients as Client[]).map((c) => (
                <tr key={c.id}>
                  <th scope="row" className="!bg-transparent !text-sm !text-ink">
                    <Link href={`/clientes/${c.id}`} className="text-brand hover:underline">
                      {c.name}
                    </Link>
                  </th>
                  <td>{c.currency}</td>
                  <td className="text-right">{formatMoney(Number(c.default_rate), c.currency)}</td>
                  <td>{c.include_tax ? "Con IVA" : "Sin IVA"}</td>
                  <td className="text-right">
                    {count(c.id)}
                    {unset(c.id) > 0 && <span className="ml-2 text-warn font-semibold">({unset(c.id)} sin modalidad)</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <Empty>Todavía no hay clientes. Créalos aquí o desde &quot;Casos por asignar&quot; después de subir un reporte.</Empty>
        )}
      </Card>
    </>
  );
}
