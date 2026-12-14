import "server-only";
import { isMonth, monthRange, previousMonth } from "@/lib/month";
import type { Supabase } from "@/lib/queries";

export type GroupBy = "cliente" | "caso" | "abogado" | "mes";
export const GROUP_LABEL: Record<GroupBy, string> = { cliente: "Cliente", caso: "Cliente y caso", abogado: "Abogado", mes: "Mes" };

export type ReportRow = { key: string; label: string; sub?: string; count: number; hours: number; pendingHours: number; billedHours: number };

export function reportParams(sp: Record<string, string | string[] | undefined>) {
  const desde = isMonth(sp.desde) ? sp.desde : previousMonth();
  const hasta = isMonth(sp.hasta) && sp.hasta >= desde ? sp.hasta : desde;
  const por = (["cliente", "caso", "abogado", "mes"] as const).includes(sp.por as GroupBy) ? (sp.por as GroupBy) : "cliente";
  const cliente = typeof sp.cliente === "string" ? sp.cliente : "";
  return { desde, hasta, por, cliente };
}

type Row = { billable_minutes: number; status: string; staff: string; work_date: string; cases: { id: string; source_client: string; source_case: string; display_name: string | null; client_id: string | null; clients: { name: string } | null } };

export async function hoursReport(supabase: Supabase, p: ReturnType<typeof reportParams>) {
  const start = monthRange(p.desde).start;
  const end = monthRange(p.hasta).end;
  const rows: Row[] = [];
  for (let from = 0; ; from += 1000) {
    let q = supabase
      .from("time_entries")
      .select("billable_minutes, status, staff, work_date, cases!inner(id, source_client, source_case, display_name, client_id, clients(name))")
      .gte("work_date", start)
      .lte("work_date", end)
      .neq("status", "no_cobrable")
      .order("work_date")
      .range(from, from + 999);
    if (p.cliente) q = q.eq("cases.client_id", p.cliente);
    const { data } = await q;
    rows.push(...((data ?? []) as unknown as Row[]));
    if (!data || data.length < 1000) break;
  }

  const groups = new Map<string, ReportRow>();
  for (const r of rows) {
    const client = r.cases.clients?.name ?? `${r.cases.source_client} (sin asignar)`;
    let key: string, lbl: string, sub: string | undefined;
    if (p.por === "cliente") [key, lbl] = [client, client];
    else if (p.por === "caso") [key, lbl, sub] = [r.cases.id, client, r.cases.display_name || r.cases.source_case];
    else if (p.por === "abogado") [key, lbl] = [r.staff, r.staff || "(sin nombre)"];
    else [key, lbl] = [r.work_date.slice(0, 7), r.work_date.slice(0, 7)];
    const g = groups.get(key) ?? { key, label: lbl, sub, count: 0, hours: 0, pendingHours: 0, billedHours: 0 };
    const h = r.billable_minutes / 60;
    g.count++;
    g.hours += h;
    if (r.status === "pendiente") g.pendingHours += h;
    if (r.status === "facturado") g.billedHours += h;
    groups.set(key, g);
  }
  const list = [...groups.values()].sort((a, b) => (p.por === "mes" ? a.key.localeCompare(b.key) : b.hours - a.hours));
  return { start, end, rows: list, total: list.reduce((s, r) => s + r.hours, 0) };
}

export async function proformaReport(supabase: Supabase, p: ReturnType<typeof reportParams>) {
  let q = supabase.from("proformas").select("status, currency, subtotal, total, clients(name)").gte("period", `${p.desde}-01`).lte("period", `${p.hasta}-01`).neq("status", "anulada");
  if (p.cliente) q = q.eq("client_id", p.cliente);
  const { data } = await q;
  const map = new Map<string, { client: string; currency: string; borrador: number; enviada: number; aprobada: number; facturada: number }>();
  for (const r of (data ?? []) as unknown as { status: "borrador" | "enviada" | "aprobada" | "facturada"; currency: string; subtotal: number; clients: { name: string } }[]) {
    const k = `${r.clients.name}|${r.currency}`;
    const g = map.get(k) ?? { client: r.clients.name, currency: r.currency, borrador: 0, enviada: 0, aprobada: 0, facturada: 0 };
    g[r.status] += Number(r.subtotal);
    map.set(k, g);
  }
  return [...map.values()].sort((a, b) => a.client.localeCompare(b.client));
}
