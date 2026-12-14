"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { audit, requireUser } from "@/lib/queries";

const str = (f: FormData, k: string) => {
  const v = String(f.get(k) ?? "").trim();
  return v === "" ? null : v;
};
const num = (f: FormData, k: string) => {
  const v = str(f, k);
  if (v == null) return null;
  const n = Number(v.replace(/[,\sQ$]/g, ""));
  return Number.isFinite(n) ? n : null;
};

function clientFields(f: FormData) {
  return {
    name: str(f, "name") ?? "",
    legal_name: str(f, "legal_name"),
    tax_id: str(f, "tax_id"),
    contact_email: str(f, "contact_email"),
    currency: str(f, "currency") === "USD" ? "USD" : "GTQ",
    default_rate: num(f, "default_rate") ?? 0,
    include_tax: f.get("include_tax") === "on",
    requires_proforma: f.get("requires_proforma") === "on",
    notes: str(f, "notes"),
  };
}

export async function createClientAction(formData: FormData) {
  const { supabase, profile } = await requireUser();
  const fields = clientFields(formData);
  if (!fields.name) throw new Error("El nombre es obligatorio");
  const { data, error } = await supabase.from("clients").insert(fields).select("id").single();
  if (error || !data) throw new Error(error?.code === "23505" ? "Ya existe un cliente con ese nombre" : "No se pudo crear el cliente");
  await audit(supabase, profile.id, "crear", "clients", data.id, fields);
  const caseId = str(formData, "assign_case");
  if (caseId) await supabase.from("cases").update({ client_id: data.id }).eq("id", caseId);
  revalidatePath("/", "layout");
  redirect(`/clientes/${data.id}`);
}

export async function updateClientAction(formData: FormData) {
  const { supabase, profile } = await requireUser();
  const id = String(formData.get("id"));
  const fields = clientFields(formData);
  const { error } = await supabase.from("clients").update(fields).eq("id", id);
  if (error) throw new Error("No se pudo guardar el cliente");
  await audit(supabase, profile.id, "editar", "clients", id, fields);
  revalidatePath(`/clientes/${id}`);
}

export async function saveCaseAction(formData: FormData) {
  const { supabase, profile } = await requireUser();
  const id = String(formData.get("id"));
  const mode = str(formData, "billing_mode");
  const fields = {
    client_id: str(formData, "client_id"),
    display_name: str(formData, "display_name"),
    billing_mode: mode && ["hora", "bolsa_mensual", "bolsa_compartida"].includes(mode) ? mode : null,
    rate: num(formData, "rate"),
    monthly_fee: mode === "bolsa_mensual" ? num(formData, "monthly_fee") : null,
    bag_hours: mode === "bolsa_mensual" ? num(formData, "bag_hours") : null,
    bag_id: mode === "bolsa_compartida" ? str(formData, "bag_id") : null,
    active: formData.get("active") !== "off",
  };
  const { error } = await supabase.from("cases").update(fields).eq("id", id);
  if (error) throw new Error("No se pudo guardar el caso");
  await audit(supabase, profile.id, "editar", "cases", id, fields);
  revalidatePath("/", "layout");
  const back = str(formData, "back");
  if (back?.startsWith("/")) redirect(back);
}

export async function saveBagAction(formData: FormData) {
  const { supabase, profile } = await requireUser();
  const id = str(formData, "id");
  const clientId = String(formData.get("client_id"));
  const fields = {
    client_id: clientId,
    name: str(formData, "name") ?? "Bolsa compartida",
    monthly_hours: num(formData, "monthly_hours") ?? 0,
    monthly_fee: num(formData, "monthly_fee") ?? 0,
    overage_rate: num(formData, "overage_rate") ?? 0,
    active: formData.get("active") !== "off",
  };
  const res = id ? await supabase.from("client_bags").update(fields).eq("id", id) : await supabase.from("client_bags").insert(fields);
  if (res.error) throw new Error("No se pudo guardar la bolsa");
  await audit(supabase, profile.id, id ? "editar" : "crear", "client_bags", id, fields);
  revalidatePath(`/clientes/${clientId}`);
}
