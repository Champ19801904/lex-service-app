"use server";

import { revalidatePath } from "next/cache";
import { audit, requireUser } from "@/lib/queries";

export async function addManualItemAction(formData: FormData) {
  const { supabase, profile } = await requireUser();
  const amount = Number(String(formData.get("amount") ?? "").replace(/[,\sQ$]/g, ""));
  const kind = String(formData.get("kind"));
  const fields = {
    client_id: String(formData.get("client_id")),
    case_id: String(formData.get("case_id") ?? "") || null,
    kind: ["gasto", "cargo", "servicio"].includes(kind) ? kind : "gasto",
    item_date: String(formData.get("item_date")),
    description: String(formData.get("description") ?? "").trim(),
    amount,
    created_by: profile.id,
  };
  if (!fields.client_id || !fields.description || !Number.isFinite(amount) || !/^\d{4}-\d{2}-\d{2}$/.test(fields.item_date)) {
    throw new Error("Completa cliente, fecha, descripción y monto");
  }
  const { data, error } = await supabase.from("manual_items").insert(fields).select("id").single();
  if (error) throw new Error("No se pudo guardar");
  await audit(supabase, profile.id, "crear", "manual_items", data.id, fields);
  revalidatePath("/", "layout");
}

export async function deleteManualItemAction(formData: FormData) {
  const { supabase, profile } = await requireUser();
  const id = String(formData.get("id"));
  const { error, count } = await supabase.from("manual_items").delete({ count: "exact" }).eq("id", id).eq("status", "pendiente");
  if (error || !count) throw new Error("Solo el administrador puede borrar, y solo si está pendiente");
  await audit(supabase, profile.id, "borrar", "manual_items", id);
  revalidatePath("/", "layout");
}
