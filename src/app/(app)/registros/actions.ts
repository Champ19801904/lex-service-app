"use server";

import { revalidatePath } from "next/cache";
import { audit, requireUser } from "@/lib/queries";

/** Ajusta el tiempo cobrable de un registro pendiente o lo marca como no cobrable. */
export async function adjustEntryAction(formData: FormData) {
  const { supabase, profile } = await requireUser();
  const id = String(formData.get("id"));
  const reason = String(formData.get("reason") ?? "").trim();
  const action = String(formData.get("action"));
  const { data: entry } = await supabase.from("time_entries").select("status, minutes").eq("id", id).single();
  if (!entry || !["pendiente", "no_cobrable"].includes(entry.status)) throw new Error("Solo se ajustan registros pendientes");

  let patch: Record<string, unknown>;
  if (action === "no_cobrable") {
    if (!reason) throw new Error("Escribe el motivo");
    patch = { status: "no_cobrable", adjust_reason: reason };
  } else if (action === "restaurar") {
    patch = { status: "pendiente", billable_minutes: entry.minutes, adjust_reason: null };
  } else {
    const h = Number(formData.get("hours") ?? 0);
    const m = Number(formData.get("mins") ?? 0);
    const minutes = Math.round(h * 60 + m);
    if (!Number.isFinite(minutes) || minutes < 0) throw new Error("Tiempo no válido");
    if (!reason) throw new Error("Escribe el motivo del ajuste");
    patch = { billable_minutes: minutes, adjust_reason: reason, status: "pendiente" };
  }
  await supabase.from("time_entries").update(patch).eq("id", id);
  await audit(supabase, profile.id, `registro_${action}`, "time_entries", id, patch);
  revalidatePath("/", "layout");
}
