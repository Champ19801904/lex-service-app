import ExcelJS from "exceljs";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/queries";
import { caseName, type Case, type TimeEntry } from "@/lib/types";

export async function GET(_: Request, ctx: RouteContext<"/proformas/[id]/excel">) {
  const { supabase } = await requireUser();
  const { id } = await ctx.params;
  const { data: pf } = await supabase.from("proformas").select("*, clients(name, legal_name)").eq("id", id).maybeSingle();
  if (!pf) return new NextResponse("No encontrada", { status: 404 });
  const [{ data: entries }, { data: lines }] = await Promise.all([
    supabase.from("time_entries").select("*, cases(*)").eq("proforma_id", id).order("work_date"),
    supabase.from("proforma_lines").select("*").eq("proforma_id", id).order("position"),
  ]);

  const wb = new ExcelJS.Workbook();
  const detail = wb.addWorksheet("Detalle");
  detail.columns = [
    { header: "Caso", key: "caso", width: 45 },
    { header: "Fecha", key: "fecha", width: 12 },
    { header: "Abogado", key: "abogado", width: 22 },
    { header: "Descripción", key: "nota", width: 80 },
    { header: "Minutos", key: "min", width: 10 },
    { header: "Horas", key: "horas", width: 10 },
  ];
  for (const e of (entries ?? []) as (TimeEntry & { cases: Case })[]) {
    detail.addRow({ caso: caseName(e.cases), fecha: e.work_date, abogado: e.staff, nota: e.note, min: e.billable_minutes, horas: e.billable_minutes / 60 });
  }
  detail.getColumn("horas").numFmt = "0.00";
  detail.getRow(1).font = { bold: true };

  const sum = wb.addWorksheet("Resumen");
  sum.columns = [
    { header: "Concepto", key: "c", width: 60 },
    { header: "Horas", key: "h", width: 10 },
    { header: "Tarifa", key: "t", width: 12 },
    { header: `Monto (${pf.currency})`, key: "m", width: 16 },
  ];
  for (const l of lines ?? []) sum.addRow({ c: l.description, h: l.hours == null ? null : Number(l.hours), t: l.rate == null ? null : Number(l.rate), m: Number(l.amount) });
  sum.addRow({});
  sum.addRow({ c: "Subtotal", m: Number(pf.subtotal) });
  if (pf.include_tax) sum.addRow({ c: "IVA 12%", m: Number(pf.tax) });
  sum.addRow({ c: "Total", m: Number(pf.total) }).font = { bold: true };
  sum.getColumn("m").numFmt = "#,##0.00";
  sum.getColumn("h").numFmt = "0.00";
  sum.getRow(1).font = { bold: true };

  const buf = await wb.xlsx.writeBuffer();
  return new NextResponse(buf as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${pf.number}.xlsx"`,
    },
  });
}
