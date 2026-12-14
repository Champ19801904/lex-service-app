import { Card, Empty, PageHeader, Table } from "@/components/ui";
import { formatDate } from "@/lib/month";
import { requireUser } from "@/lib/queries";
import { Uploader } from "./uploader";

export default async function SubirPage() {
  const { supabase } = await requireUser();
  const { data: imports } = await supabase
    .from("imports")
    .select("id, file_name, uploaded_at, period_start, period_end, rows_total, rows_new, rows_duplicate, profiles(full_name)")
    .order("uploaded_at", { ascending: false })
    .limit(20);

  return (
    <>
      <PageHeader title="Subir reportes" subtitle="Sube el Excel del mes tal como sale del sistema de tiempos. La app revisa el formato y te muestra qué va a entrar antes de guardarlo." />
      <Uploader />
      <Card title="Historial de cargas">
        {imports?.length ? (
          <Table>
            <thead>
              <tr>
                <th scope="col">Archivo</th>
                <th scope="col">Subido por</th>
                <th scope="col">Fecha</th>
                <th scope="col">Periodo</th>
                <th scope="col" className="text-right">Nuevos</th>
                <th scope="col" className="text-right">Omitidos</th>
              </tr>
            </thead>
            <tbody>
              {imports.map((i) => (
                <tr key={i.id}>
                  <td>{i.file_name}</td>
                  <td>{(i.profiles as unknown as { full_name: string } | null)?.full_name ?? "—"}</td>
                  <td>{new Date(i.uploaded_at).toLocaleString("es-GT", { timeZone: "America/Guatemala" })}</td>
                  <td>{i.period_start && i.period_end ? `${formatDate(i.period_start)} al ${formatDate(i.period_end)}` : "—"}</td>
                  <td className="text-right">{i.rows_new}</td>
                  <td className="text-right">{i.rows_duplicate}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <Empty>Todavía no se ha subido ningún reporte.</Empty>
        )}
      </Card>
    </>
  );
}
