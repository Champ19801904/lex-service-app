import ExcelJS from "exceljs";
import { NextResponse, type NextRequest } from "next/server";
import { requireUser } from "@/lib/queries";
import { GROUP_LABEL, hoursReport, proformaReport, reportParams } from "@/lib/report";

export async function GET(request: NextRequest) {
  const { supabase } = await requireUser();
  const p = reportParams(Object.fromEntries(request.nextUrl.searchParams));
  const [hours, pf] = await Promise.all([hoursReport(supabase, p), proformaReport(supabase, p)]);

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Horas");
  ws.columns = [
    { header: GROUP_LABEL[p.por], key: "label", width: 40 },
    ...(p.por === "caso" ? [{ header: "Caso", key: "sub", width: 50 }] : []),
    { header: "Registros", key: "count", width: 12 },
    { header: "Horas", key: "hours", width: 12 },
    { header: "Pendientes", key: "pendingHours", width: 12 },
    { header: "Facturadas", key: "billedHours", width: 12 },
  ];
  for (const r of hours.rows) ws.addRow(r);
  ws.addRow({ label: "Total", hours: hours.total }).font = { bold: true };
  ["hours", "pendingHours", "billedHours"].forEach((k) => (ws.getColumn(k).numFmt = "0.00"));
  ws.getRow(1).font = { bold: true };

  const ws2 = wb.addWorksheet("Proformas");
  ws2.columns = [
    { header: "Cliente", key: "client", width: 40 },
    { header: "Moneda", key: "currency", width: 10 },
    { header: "Borrador", key: "borrador", width: 14 },
    { header: "Esperando OC", key: "enviada", width: 14 },
    { header: "Por facturar", key: "aprobada", width: 14 },
    { header: "Facturado", key: "facturada", width: 14 },
  ];
  for (const r of pf) ws2.addRow(r);
  ["borrador", "enviada", "aprobada", "facturada"].forEach((k) => (ws2.getColumn(k).numFmt = "#,##0.00"));
  ws2.getRow(1).font = { bold: true };

  const buf = await wb.xlsx.writeBuffer();
  return new NextResponse(buf as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="reporte-${p.desde}-a-${p.hasta}.xlsx"`,
    },
  });
}
