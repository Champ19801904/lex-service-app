"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isMonth } from "@/lib/month";
import { audit, clientBilling, requireUser } from "@/lib/queries";

export async function createProformaAction(formData: FormData) {
  const { supabase, profile } = await requireUser();
  const clientId = String(formData.get("client_id"));
  const month = String(formData.get("month"));
  if (!isMonth(month)) throw new Error("Mes no válido");

  const { data: existing } = await supabase
    .from("proformas")
    .select("id, number")
    .eq("client_id", clientId)
    .eq("period", `${month}-01`)
    .neq("status", "anulada")
    .maybeSingle();
  if (existing) redirect(`/proformas/${existing.id}?aviso=existe`);

  const b = await clientBilling(supabase, clientId, month);
  if (!b.lines.length) throw new Error("No hay nada pendiente por cobrar en ese mes");

  const { data: pf, error } = await supabase
    .from("proformas")
    .insert({
      client_id: clientId,
      period: `${month}-01`,
      currency: b.client.currency,
      include_tax: b.client.include_tax,
      subtotal: b.totals.subtotal,
      tax: b.totals.tax,
      total: b.totals.total,
      created_by: profile.id,
    })
    .select("id, number")
    .single();
  if (error || !pf) throw new Error("No se pudo crear la proforma");

  await supabase.from("proforma_lines").insert(
    b.lines.map((l, i) => ({ proforma_id: pf.id, position: i, kind: l.kind, case_id: l.caseId ?? null, description: l.description, hours: l.hours ?? null, rate: l.rate ?? null, amount: l.amount })),
  );

  // Solo entran los registros de casos con modalidad; los demás siguen pendientes.
  const configured = new Set(b.cases.filter((c) => c.billing_mode).map((c) => c.id));
  const entryIds = b.entries.filter((e) => configured.has(e.case_id)).map((e) => e.id);
  for (let i = 0; i < entryIds.length; i += 200) {
    await supabase.from("time_entries").update({ status: "en_proforma", proforma_id: pf.id }).in("id", entryIds.slice(i, i + 200));
  }
  if (b.manual.length) await supabase.from("manual_items").update({ status: "en_proforma", proforma_id: pf.id }).in("id", b.manual.map((m) => m.id));

  await audit(supabase, profile.id, "crear", "proformas", pf.id, { number: pf.number, month, total: b.totals.total });
  revalidatePath("/", "layout");
  redirect(`/proformas/${pf.id}`);
}

type Transition = "enviada" | "aprobada" | "facturada" | "anulada";

export async function updateProformaStatus(formData: FormData) {
  const { supabase, profile } = await requireUser();
  const id = String(formData.get("id"));
  const to = String(formData.get("to")) as Transition;
  const { data: pf } = await supabase.from("proformas").select("status").eq("id", id).single();
  if (!pf) throw new Error("Proforma no encontrada");

  const allowed: Record<Transition, string[]> = {
    enviada: ["borrador"],
    aprobada: ["borrador", "enviada"],
    facturada: ["aprobada", "enviada"],
    anulada: ["borrador", "enviada", "aprobada"],
  };
  if (!allowed[to]?.includes(pf.status)) throw new Error("Ese cambio de estado no está permitido");

  const now = new Date().toISOString();
  const patch: Record<string, unknown> = { status: to };
  let itemStatus: string | null = null;
  if (to === "enviada") patch.sent_at = now;
  if (to === "aprobada") {
    const po = String(formData.get("po_number") ?? "").trim();
    if (!po) throw new Error("Escribe el número de orden de compra");
    Object.assign(patch, { po_number: po, approved_at: now });
    itemStatus = "aprobado";
  }
  if (to === "facturada") {
    const inv = String(formData.get("invoice_number") ?? "").trim();
    if (!inv) throw new Error("Escribe el número de factura del ERP");
    Object.assign(patch, { invoice_number: inv, invoiced_at: now });
    itemStatus = "facturado";
  }

  await supabase.from("proformas").update(patch).eq("id", id);
  if (to === "anulada") {
    // Los registros vuelven a quedar pendientes para incluirlos en otra proforma.
    await supabase.from("time_entries").update({ status: "pendiente", proforma_id: null }).eq("proforma_id", id);
    await supabase.from("manual_items").update({ status: "pendiente", proforma_id: null }).eq("proforma_id", id);
  } else if (itemStatus) {
    await supabase.from("time_entries").update({ status: itemStatus }).eq("proforma_id", id);
    await supabase.from("manual_items").update({ status: itemStatus }).eq("proforma_id", id);
  }
  await audit(supabase, profile.id, `estado_${to}`, "proformas", id, patch);
  revalidatePath("/", "layout");
}
