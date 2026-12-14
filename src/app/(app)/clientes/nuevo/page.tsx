import { Card, PageHeader } from "@/components/ui";
import { ClientForm } from "@/components/client-form";
import { requireUser } from "@/lib/queries";
import { createClientAction } from "../actions";

export default async function NuevoClientePage({ searchParams }: PageProps<"/clientes/nuevo">) {
  await requireUser();
  const { nombre, caso } = await searchParams;
  return (
    <>
      <PageHeader crumb="Clientes /" title="Nuevo cliente" />
      <Card className="max-w-xl">
        <ClientForm action={createClientAction} defaultName={typeof nombre === "string" ? nombre : undefined} assignCase={typeof caso === "string" ? caso : undefined} />
      </Card>
    </>
  );
}
