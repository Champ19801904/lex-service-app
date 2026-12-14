import ExcelJS from "exceljs";

/** Una fila del reporte de horas, ya normalizada. */
export type ParsedEntry = {
  rowNumber: number;
  sourceClient: string;
  sourceCase: string;
  staff: string;
  workDate: string; // YYYY-MM-DD
  note: string;
  minutes: number; // minutos enteros, sin redondeo de horas
  dedupeKey: string;
};

export type ParseIssue = { rowNumber: number; message: string };

export type ParseResult = {
  sheetName: string;
  entries: ParsedEntry[];
  issues: ParseIssue[];
  periodStart: string | null;
  periodEnd: string | null;
  totalMinutes: number;
};

/** Columnas del reporte (exportación de WorkflowMax). Grupo y Submitted se ignoran. */
export const REQUIRED_HEADERS = {
  client: "[Job] Client",
  case: "[Job] Name",
  staff: "[Staff] Name",
  date: "[Time] Date",
  note: "[Time] Note",
  time: "[Time] Time",
} as const;

const EXCEL_EPOCH_MS = Date.UTC(1899, 11, 30);
const MS_PER_DAY = 86_400_000;

/** Decodifica entidades HTML que vienen en el export (ej. "Panam&#xE1;"). */
export function decodeEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function cellText(value: ExcelJS.CellValue): string {
  if (value == null) return "";
  if (typeof value === "string") return decodeEntities(value).trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "object") {
    if ("richText" in value) return decodeEntities(value.richText.map((r) => r.text).join("")).trim();
    if ("text" in value && typeof value.text === "string") return decodeEntities(value.text).trim();
    if ("result" in value && value.result != null) return cellText(value.result as ExcelJS.CellValue);
  }
  return String(value).trim();
}

/**
 * Convierte la celda de tiempo a minutos. Acepta:
 * - hora de Excel (Date desde 1899-12-30, también > 24 h)
 * - número de Excel (fracción de día)
 * - texto "h:mm" o "h:mm:ss"
 */
export function toMinutes(value: ExcelJS.CellValue): number | null {
  if (value == null || value === "") return null;
  if (value instanceof Date) {
    return Math.round((value.getTime() - EXCEL_EPOCH_MS) / 60_000);
  }
  if (typeof value === "number") return Math.round(value * 1440);
  if (typeof value === "object" && "result" in value) return toMinutes(value.result as ExcelJS.CellValue);
  const text = cellText(value);
  const m = text.match(/^(\d+):(\d{1,2})(?::(\d{1,2}))?$/);
  if (m) return Number(m[1]) * 60 + Number(m[2]) + Math.round(Number(m[3] ?? 0) / 60);
  return null;
}

export function toIsoDate(value: ExcelJS.CellValue): string | null {
  if (value == null || value === "") return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "number") return new Date(EXCEL_EPOCH_MS + value * MS_PER_DAY).toISOString().slice(0, 10);
  const text = cellText(value);
  let m = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); // dd/mm/aaaa
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return null;
}

async function sha256(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}

function norm(s: string) {
  return s.normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();
}

export async function parseTimeReport(buffer: ArrayBuffer): Promise<ParseResult> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);

  // La hoja cambia de nombre en cada descarga: se busca la que tenga los encabezados.
  let sheet: ExcelJS.Worksheet | undefined;
  let headerRow = 0;
  const cols: Partial<Record<keyof typeof REQUIRED_HEADERS, number>> = {};
  for (const ws of wb.worksheets) {
    for (let r = 1; r <= Math.min(ws.rowCount, 10) && !sheet; r++) {
      const row = ws.getRow(r);
      const found: typeof cols = {};
      row.eachCell((cell, col) => {
        const text = cellText(cell.value);
        for (const [key, header] of Object.entries(REQUIRED_HEADERS)) {
          if (text.toLowerCase() === header.toLowerCase()) found[key as keyof typeof REQUIRED_HEADERS] = col;
        }
      });
      if (Object.keys(found).length === Object.keys(REQUIRED_HEADERS).length) {
        sheet = ws;
        headerRow = r;
        Object.assign(cols, found);
      }
    }
    if (sheet) break;
  }

  if (!sheet) {
    const missing = Object.values(REQUIRED_HEADERS).join(", ");
    throw new Error(`El archivo no tiene el formato esperado. Faltan columnas: ${missing}`);
  }

  const entries: ParsedEntry[] = [];
  const issues: ParseIssue[] = [];
  const seen = new Map<string, number>();

  for (let r = headerRow + 1; r <= sheet.rowCount; r++) {
    const row = sheet.getRow(r);
    const get = (k: keyof typeof REQUIRED_HEADERS) => row.getCell(cols[k]!).value;
    const sourceClient = cellText(get("client"));
    const sourceCase = cellText(get("case"));
    const staff = cellText(get("staff"));
    const note = cellText(get("note"));
    const rawTime = get("time");
    const rawDate = get("date");

    if (!sourceClient && !sourceCase && !staff && rawTime == null) continue; // fila vacía

    const minutes = toMinutes(rawTime);
    const workDate = toIsoDate(rawDate);
    if (!sourceClient) issues.push({ rowNumber: r, message: "Falta el cliente" });
    if (!sourceCase) issues.push({ rowNumber: r, message: "Falta el caso" });
    if (minutes == null || minutes < 0) issues.push({ rowNumber: r, message: "Tiempo no válido" });
    if (!workDate) issues.push({ rowNumber: r, message: "Fecha no válida" });
    if (!sourceClient || !sourceCase || minutes == null || minutes < 0 || !workDate) continue;

    // Clave para no cargar dos veces el mismo registro. Si hay filas idénticas en el
    // mismo archivo se distinguen por el número de ocurrencia.
    const base = [sourceClient, sourceCase, staff, workDate, minutes, note].map((v) => norm(String(v))).join("|");
    const occurrence = (seen.get(base) ?? 0) + 1;
    seen.set(base, occurrence);
    const dedupeKey = await sha256(`${base}|${occurrence}`);

    entries.push({ rowNumber: r, sourceClient, sourceCase, staff, workDate, note, minutes, dedupeKey });
  }

  const dates = entries.map((e) => e.workDate).sort();
  return {
    sheetName: sheet.name,
    entries,
    issues,
    periodStart: dates[0] ?? null,
    periodEnd: dates.at(-1) ?? null,
    totalMinutes: entries.reduce((s, e) => s + e.minutes, 0),
  };
}
