import { Card, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/queries";
import { PasswordForm } from "./form";

export default async function CuentaPage({ searchParams }: PageProps<"/cuenta">) {
  const { user, profile } = await requireUser();
  const { definir } = await searchParams;
  return (
    <>
      <PageHeader title="Mi cuenta" subtitle={`${profile.full_name} · ${user.email}`} />
      <Card title={definir ? "Define tu contraseña para entrar" : "Cambiar contraseña"}>
        <PasswordForm />
      </Card>
    </>
  );
}
