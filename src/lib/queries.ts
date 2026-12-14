import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { computeBilling, computeTotals, type CaseConfig, type SharedBag } from "@/lib/billing";
import { monthRange } from "@/lib/month";
import { caseName, type Case, type Client, type ClientBag, type ManualItem, type TimeEntry } from "@/lib/types";

export type Supabase = Awaited<ReturnType<typeof createClient>>;

export async function requireUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  const { data: profile, error } = await supabase.from("profiles").select("id, full_name, role").eq("id", data.user.id).maybeSingle();
  if (error) console.error("No se pudo leer el perfil", error);
  if (!profile) redirect(error ? "/login?error=permisos" : "/login?error=sin-perfil");
  return { supabase, user: data.user, profile: profile as { id: string; full_name: string; role: "admin" | "equipo" } };
}

export async function audit(supabase: Supabase, userId: string, action: string, entity: string, entityId: string | null, details?: unknown) {
  await supabase.from("audit_log").insert({ user_id: userId, action, entity, entity_id: entityId, details: details ?? null });
}

export function toCaseConfig(c: Case): CaseConfig | null {
  if (!c.billing_mode) return null;
  return {
    id: c.id,
    name: caseName(c),
    mode: c.billing_mode,
    rate: Number(c.rate ?? 0),
    monthlyFee: c.monthly_fee == null ? null : Number(c.monthly_fee),
    bagHours: c.bag_hours == null ? null : Number(c.bag_hours),
    bagId: c.bag_id,
  };
}

export function toSharedBag(b: ClientBag): SharedBag {
  return { id: b.id, name: b.name, monthlyFee: Number(b.monthly_fee), bagHours: Number(b.monthly_hours), rate: Number(b.overage_rate) };
}

/**
 * Lo que se le cobraría a un cliente en un mes, a partir de los registros en los estados dados.
 * Por defecto solo lo pendiente (lo que aún no está en una proforma).
 */
export async function clientBilling(supabase: Supabase, clientId: string, month: string, statuses: string[] = ["pendiente"]) {
  const { start, end } = monthRange(month);
  const [{ data: client }, { data: cases }, { data: bags }] = await Promise.all([
    supabase.from("clients").select("*").eq("id", clientId).single(),
    supabase.from("cases").select("*").eq("client_id", clientId).order("source_case"),
    supabase.from("client_bags").select("*").eq("client_id", clientId).eq("active", true).order("name"),
  ]);
  if (!client) throw new Error("Cliente no encontrado");
  const caseList = (cases ?? []) as Case[];
  const caseIds = caseList.map((c) => c.id);

  const [{ data: entries }, { data: manual }] = await Promise.all([
    caseIds.length
      ? supabase.from("time_entries").select("*").in("case_id", caseIds).in("status", statuses).gte("work_date", start).lte("work_date", end).order("work_date")
      : Promise.resolve({ data: [] as TimeEntry[] }),
    supabase.from("manual_items").select("*").eq("client_id", clientId).in("status", statuses).gte("item_date", start).lte("item_date", end).order("item_date"),
  ]);

  const entryList = (entries ?? []) as TimeEntry[];
  const manualList = (manual ?? []) as ManualItem[];
  const minutesByCase: Record<string, number> = {};
  for (const e of entryList) minutesByCase[e.case_id] = (minutesByCase[e.case_id] ?? 0) + e.billable_minutes;

  const configs = caseList.map(toCaseConfig).filter((c): c is CaseConfig => c !== null);
  const bagList = ((bags ?? []) as ClientBag[]).filter((b) => caseList.some((c) => c.bag_id === b.id && c.billing_mode === "bolsa_compartida"));
  const result = computeBilling(
    configs,
    minutesByCase,
    bagList.map(toSharedBag),
    manualList.map((m) => ({ description: `${m.kind === "gasto" ? "Gasto" : m.kind === "cargo" ? "Cargo" : "Servicio"}: ${m.description}`, amount: Number(m.amount) })),
  );
  const c = client as Client;
  const totals = computeTotals(result.subtotal, c.include_tax);
  const unconfigured = caseList.filter((x) => !x.billing_mode && (minutesByCase[x.id] ?? 0) > 0);

  return { client: c, cases: caseList, bags: (bags ?? []) as ClientBag[], entries: entryList, manual: manualList, minutesByCase, ...result, totals, unconfigured };
}

/** Clientes con algo pendiente de cobro en el mes. */
export async function pendingClientIds(supabase: Supabase, month: string) {
  const { start, end } = monthRange(month);
  const [{ data: entries }, { data: manual }] = await Promise.all([
    supabase.from("time_entries").select("case_id, cases!inner(client_id)").eq("status", "pendiente").gte("work_date", start).lte("work_date", end).not("cases.client_id", "is", null),
    supabase.from("manual_items").select("client_id").eq("status", "pendiente").gte("item_date", start).lte("item_date", end),
  ]);
  const ids = new Set<string>();
  for (const e of (entries ?? []) as unknown as { cases: { client_id: string } }[]) ids.add(e.cases.client_id);
  for (const m of manual ?? []) ids.add(m.client_id);
  return [...ids];
}
