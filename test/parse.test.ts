import { existsSync, readFileSync } from "node:fs";
import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { decodeEntities, parseTimeReport } from "@/lib/excel/parse";

const HEADERS = ["[Job] Client", "[Job] Name", "[Staff] Name", "[Job] Grupo", "[Time] Date", "[Time] Note", "[Time] Submitted", "[Time] Time"];
const t = (h: number, m: number) => new Date(Date.UTC(1899, 11, 30, h, m));

async function workbook(rows: unknown[][]) {
  const wb = new ExcelJS.Workbook();
  wb.addWorksheet("20261211094157-Cargabilidad_mes").addRows([HEADERS, ...rows]);
  wb.addWorksheet("Hoja1");
  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}

describe("parseTimeReport", () => {
  it("lee el formato, convierte el tiempo a minutos y decodifica entidades", async () => {
    const buf = await workbook([
      ["Cliente A", "Caso 1", "Abogada", "Panam&#xE1;", new Date(Date.UTC(2026, 10, 3)), "Nota", "No", t(1, 33)],
      ["Cliente A", "Caso 1", "Abogada", "G3", new Date(Date.UTC(2026, 10, 27)), "Otra", "Yes", t(0, 20)],
    ]);
    const r = await parseTimeReport(buf);
    expect(r.entries).toHaveLength(2);
    expect(r.entries[0].minutes).toBe(93);
    expect(r.entries[0].workDate).toBe("2026-11-03");
    expect(r.periodStart).toBe("2026-11-03");
    expect(r.periodEnd).toBe("2026-11-27");
    expect(r.totalMinutes).toBe(113);
    expect(decodeEntities("Panam&#xE1;")).toBe("Panamá");
  });

  it("filas idénticas reciben claves distintas, y la misma carga produce las mismas claves", async () => {
    const row = ["C", "K", "S", "", new Date(Date.UTC(2026, 10, 3)), "N", "No", t(0, 15)];
    const buf = await workbook([row, row]);
    const a = await parseTimeReport(buf);
    const b = await parseTimeReport(buf);
    expect(a.entries[0].dedupeKey).not.toBe(a.entries[1].dedupeKey);
    expect(a.entries.map((e) => e.dedupeKey)).toEqual(b.entries.map((e) => e.dedupeKey));
  });

  it("rechaza un archivo con otro formato", async () => {
    const wb = new ExcelJS.Workbook();
    wb.addWorksheet("x").addRow(["Cliente", "Horas"]);
    await expect(parseTimeReport((await wb.xlsx.writeBuffer()) as ArrayBuffer)).rejects.toThrow(/formato esperado/);
  });

  const sample = "test/fixtures/muestra.xlsx";
  it.skipIf(!existsSync(sample))("lee el reporte real de ejemplo (45 filas, 64 h)", async () => {
    const buf = readFileSync(sample);
    const r = await parseTimeReport(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer);
    expect(r.entries).toHaveLength(45);
    expect(r.issues).toHaveLength(0);
    expect(r.totalMinutes).toBe(64 * 60);
    expect(r.periodStart).toBe("2026-11-02");
    expect(r.entries.some((e) => e.sourceClient === "Godoy Córdoba")).toBe(true);
  });
});
