import Link from "next/link";
import { Card, Empty, PageHeader } from "@/components/ui";
import { CaseForm } from "@/components/case-form";
import { requireUser } from "@/lib/queries";
import type { Case, ClientBag } from "@/lib/types";

export default async function CasosPage() {
  const { supabase } = await requireUser();
  const [{ data: cases }, { data: clients }, { data: bags }] = await Promise.all([
    supabase.from("cases").select("*").or("client_id.is.null,billing_mode.is.null").order("source_client").order("source_case"),
    supabase.from("clients").select("id, name").order("name"),
    supabase.from("client_bags").select("*").eq("active", true),
  ]);
  const list = (cases ?? []) as Case[];

  return (
    <>
      <PageHeader
        title="Casos por asignar"
        subtitle="Casos que llegaron en los reportes y todavía no tienen cliente final o modalidad de cobro. Sus horas no se cobran hasta completarlos."
      />
      {list.length === 0 ? (
        <Card>
          <Empty>Todo asignado. No hay casos pendientes.</Empty>
        </Card>
      ) : (
        list.map((c) => (
          <Card key={c.id}>
            <div className="flex flex-wrap justify-between gap-2">
              <div>
                <div className="font-semibold">{c.source_case}</div>
                <div className="text-[13px] text-muted">Cliente en el Excel: {c.source_client}</div>
              </div>
              <Link href={`/clientes/nuevo?nombre=${encodeURIComponent(c.source_client)}&caso=${c.id}`} className="text-sm text-brand font-semibold hover:underline min-h-11 flex items-center">
                Crear cliente nuevo
              </Link>
            </div>
            <CaseForm kase={c} clients={clients ?? []} bags={((bags ?? []) as ClientBag[]).filter((b) => b.client_id === c.client_id)} back="/casos" />
          </Card>
        ))
      )}
    </>
  );
}
