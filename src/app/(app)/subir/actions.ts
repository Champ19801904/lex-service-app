"use server";

import { revalidatePath } from "next/cache";
import { parseTimeReport, type ParsedEntry } from "@/lib/excel/parse";
import { audit, requireUser, type Supabase } from "@/lib/queries";

export type PreviewRow = Pick<ParsedEntry, "rowNumber" | "sourceClient" | "sourceCase" | "staff" | "workDate" | "note" | "minutes"> & {
  state: "nueva" | "duplicada" | "caso_nuevo";
};

export type PreviewResult =
  | { error: string }
  | {
      fileName: string;
      sheetName: string;
      periodStart: string | null;
      periodEnd: string | null;
      totalMinutes: number;
      counts: { total: number; nuevas: number; duplicadas: number; casosNuevos: number; staff: number };
      newCases: { sourceClient: string; sourceCase: string }[];
      issues: { rowNumber: number; message: string }[];
      rows: PreviewRow[];
    };

async function readFile(formData: FormData) {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) throw new Error("Elige un archivo .xlsx.");
  if (!file.name.toLowerCase().endsWith(".xlsx")) throw new Error("El archivo debe ser .xlsx (Excel).");
  const parsed = await parseTimeReport(await file.arrayBuffer());
  return { file, parsed };
}

const caseKey = (client: string, kase: string) => `${client}\u0000${kase}`;

async function existingKeys(supabase: Supabase, keys: string[]) {
  const found = new Set<string>();
  for (let i = 0; i < keys.length; i += 200) {
    const { data } = await supabase.from("time_entries").select("dedupe_key").in("dedupe_key", keys.slice(i, i + 200));
    for (const r of data ?? []) found.add(r.dedupe_key);
  }
  return found;
}

async function existingCases(supabase: Supabase, clients: string[]) {
  const map = new Map<string, string>();
  if (!clients.length) return map;
  const { data } = await supabase.from("cases").select("id, source_client, source_case").in("source_client", clients);
  for (const c of data ?? []) map.set(caseKey(c.source_client, c.source_case), c.id);
  return map;
}

export async function previewImport(_: unknown, formData: FormData): Promise<PreviewResult> {
  try {
    const { supabase } = await requireUser();
    const { file, parsed } = await readFile(formData);
    const dupes = await existingKeys(supabase, parsed.entries.map((e) => e.dedupeKey));
    const cases = await existingCases(supabase, [...new Set(parsed.entries.map((e) => e.sourceClient))]);

    const newCases = new Map<string, { sourceClient: string; sourceCase: string }>();
    const rows: PreviewRow[] = parsed.entries.map((e) => {
      const k = caseKey(e.sourceClient, e.sourceCase);
      const isNewCase = !cases.has(k);
      if (isNewCase) newCases.set(k, { sourceClient: e.sourceClient, sourceCase: e.sourceCase });
      return {
        rowNumber: e.rowNumber,
        sourceClient: e.sourceClient,
        sourceCase: e.sourceCase,
        staff: e.staff,
        workDate: e.workDate,
        note: e.note,
        minutes: e.minutes,
        state: dupes.has(e.dedupeKey) ? "duplicada" : isNewCase ? "caso_nuevo" : "nueva",
      };
    });

    return {
      fileName: file.name,
      sheetName: parsed.sheetName,
      periodStart: parsed.periodStart,
      periodEnd: parsed.periodEnd,
      totalMinutes: parsed.totalMinutes,
      counts: {
        total: rows.length,
        nuevas: rows.filter((r) => r.state !== "duplicada").length,
        duplicadas: rows.filter((r) => r.state === "duplicada").length,
        casosNuevos: newCases.size,
        staff: new Set(rows.map((r) => r.staff)).size,
      },
      newCases: [...newCases.values()],
      issues: parsed.issues,
      rows,
    };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "No se pudo leer el archivo." };
  }
}

export type ConfirmResult = { error: string } | { ok: true; nuevas: number; duplicadas: number; casosNuevos: number };

export async function confirmImport(_: unknown, formData: FormData): Promise<ConfirmResult> {
  try {
    const { supabase, profile } = await requireUser();
    const { file, parsed } = await readFile(formData);
    if (!parsed.entries.length) return { error: "El archivo no tiene registros." };

    // 1. Casos nuevos. Si ya existe un cliente con el mismo nombre se vincula; la modalidad se define después.
    const clientNames = [...new Set(parsed.entries.map((e) => e.sourceClient))];
    const cases = await existingCases(supabase, clientNames);
    const { data: clients } = await supabase.from("clients").select("id, name").in("name", clientNames);
    const clientByName = new Map((clients ?? []).map((c) => [c.name, c.id]));
    const toCreate = new Map<string, { source_client: string; source_case: string; client_id: string | null }>();
    for (const e of parsed.entries) {
      const k = caseKey(e.sourceClient, e.sourceCase);
      if (!cases.has(k)) toCreate.set(k, { source_client: e.sourceClient, source_case: e.sourceCase, client_id: clientByName.get(e.sourceClient) ?? null });
    }
    if (toCreate.size) {
      const { data, error } = await supabase.from("cases").insert([...toCreate.values()]).select("id, source_client, source_case");
      if (error) throw new Error("No se pudieron crear los casos nuevos.");
      for (const c of data ?? []) cases.set(caseKey(c.source_client, c.source_case), c.id);
    }

    // 2. Registro de la carga
    const { data: imp, error: impErr } = await supabase
      .from("imports")
      .insert({ file_name: file.name, uploaded_by: profile.id, period_start: parsed.periodStart, period_end: parsed.periodEnd, rows_total: parsed.entries.length })
      .select("id")
      .single();
    if (impErr || !imp) throw new Error("No se pudo registrar la carga.");

    // 3. Registros de tiempo; los que ya existen (misma clave) se omiten.
    const rows = parsed.entries.map((e) => ({
      import_id: imp.id,
      case_id: cases.get(caseKey(e.sourceClient, e.sourceCase))!,
      staff: e.staff,
      work_date: e.workDate,
      note: e.note,
      minutes: e.minutes,
      billable_minutes: e.minutes,
      dedupe_key: e.dedupeKey,
    }));
    let nuevas = 0;
    for (let i = 0; i < rows.length; i += 500) {
      const { data, error } = await supabase.from("time_entries").upsert(rows.slice(i, i + 500), { onConflict: "dedupe_key", ignoreDuplicates: true }).select("id");
      if (error) throw new Error("No se pudieron guardar los registros.");
      nuevas += data?.length ?? 0;
    }
    const duplicadas = rows.length - nuevas;
    await supabase.from("imports").update({ rows_new: nuevas, rows_duplicate: duplicadas }).eq("id", imp.id);
    await audit(supabase, profile.id, "cargar_reporte", "imports", imp.id, { file: file.name, nuevas, duplicadas, casosNuevos: toCreate.size });

    revalidatePath("/", "layout");
    return { ok: true, nuevas, duplicadas, casosNuevos: toCreate.size };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "No se pudo cargar el archivo." };
  }
}
