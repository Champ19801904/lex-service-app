"use client";

import Link from "next/link";
import { useActionState, useRef, useState } from "react";
import { confirmImport, previewImport } from "./actions";
import { btnPrimary, btnSecondary, Notice, Table } from "@/components/ui";
import { formatDate } from "@/lib/month";

const fmtTime = (min: number) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")}`;
const fmtHours = (min: number) => (min / 60).toFixed(3);

export function Uploader() {
  const formRef = useRef<HTMLFormElement>(null);
  const [fileName, setFileName] = useState("");
  const [preview, previewAction, previewing] = useActionState(previewImport, null);
  const [result, confirmAction, confirming] = useActionState(confirmImport, null);
  const showPreview = preview && !("error" in preview) && !(result && "ok" in result);

  return (
    <form ref={formRef} action={previewAction} className="flex flex-col gap-6">
      <label className="relative flex flex-col items-center justify-center gap-2.5 min-h-44 border-2 border-dashed border-slate-400 rounded-xl bg-white cursor-pointer text-center p-6 hover:border-brand">
        <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#0F5E63" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 16V4" />
          <path d="M7 9l5-5 5 5" />
          <path d="M4 20h16" />
        </svg>
        <span className="text-base font-semibold">{fileName || "Elige el archivo .xlsx del reporte de horas"}</span>
        <span className="text-[13px] text-muted">Formato esperado: Client · Job Name · Staff · Date · Note · Time (las columnas Grupo y Submitted se ignoran)</span>
        <input
          name="file"
          type="file"
          accept=".xlsx"
          required
          className="absolute inset-0 opacity-0 cursor-pointer"
          onChange={(e) => {
            setFileName(e.target.files?.[0]?.name ?? "");
            if (e.target.files?.[0]) formRef.current?.requestSubmit();
          }}
        />
      </label>

      {previewing && <Notice>Leyendo el archivo…</Notice>}
      {preview && "error" in preview && <Notice tone="error">{preview.error}</Notice>}
      {result && "error" in result && <Notice tone="error">{result.error}</Notice>}
      {result && "ok" in result && (
        <Notice tone="ok">
          Carga lista: {result.nuevas} registros nuevos{result.duplicadas ? `, ${result.duplicadas} ya estaban cargados y se omitieron` : ""}.
          {result.casosNuevos > 0 && (
            <>
              {" "}
              Hay {result.casosNuevos} casos nuevos: <Link href="/casos" className="underline font-semibold">asígnalos a su cliente y modalidad</Link>.
            </>
          )}
        </Notice>
      )}

      {showPreview && (
        <section className="bg-white border border-line rounded-xl p-5 flex flex-col gap-4">
          <div className="flex flex-wrap justify-between items-center gap-3">
            <div>
              <h2 className="text-[17px] font-semibold">Vista previa: {preview.fileName}</h2>
              <p className="text-[13px] text-muted mt-1">
                {preview.periodStart && preview.periodEnd ? `Periodo: ${formatDate(preview.periodStart)} al ${formatDate(preview.periodEnd)} · ` : ""}
                {preview.counts.staff} abogados · {(preview.totalMinutes / 60).toFixed(2)} h en total
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-[13px] font-semibold">
              <span className="px-3 py-1.5 rounded-full bg-brand-soft text-brand-dark">{preview.counts.nuevas} por cargar</span>
              {preview.counts.casosNuevos > 0 && <span className="px-3 py-1.5 rounded-full bg-warn-soft text-warn">{preview.counts.casosNuevos} casos nuevos</span>}
              <span className="px-3 py-1.5 rounded-full bg-slate-100 text-slate-700">{preview.counts.duplicadas} ya cargadas</span>
            </div>
          </div>
          {preview.issues.length > 0 && (
            <Notice tone="warn">
              {preview.issues.length} filas no se pueden cargar:{" "}
              {preview.issues.slice(0, 5).map((i) => `fila ${i.rowNumber} (${i.message})`).join(", ")}
              {preview.issues.length > 5 ? "…" : ""}
            </Notice>
          )}
          <Table>
            <thead>
              <tr>
                <th scope="col">Cliente</th>
                <th scope="col">Caso</th>
                <th scope="col">Abogado</th>
                <th scope="col">Fecha</th>
                <th scope="col">Nota</th>
                <th scope="col" className="text-right">Tiempo</th>
                <th scope="col" className="text-right">Horas</th>
                <th scope="col">Revisión</th>
              </tr>
            </thead>
            <tbody>
              {preview.rows.map((r) => (
                <tr key={r.rowNumber} className={r.state === "caso_nuevo" ? "bg-amber-50/50" : r.state === "duplicada" ? "text-slate-400" : ""}>
                  <td>{r.sourceClient}</td>
                  <td className="min-w-48">{r.sourceCase}</td>
                  <td className="whitespace-nowrap">{r.staff}</td>
                  <td className="whitespace-nowrap">{formatDate(r.workDate)}</td>
                  <td className="min-w-64 max-w-md">
                    <span className="line-clamp-2" title={r.note}>{r.note}</span>
                  </td>
                  <td className="text-right tabular-nums">{fmtTime(r.minutes)}</td>
                  <td className="text-right tabular-nums">{fmtHours(r.minutes)}</td>
                  <td className="whitespace-nowrap font-semibold">
                    {r.state === "nueva" && <span className="text-brand-dark">Lista</span>}
                    {r.state === "caso_nuevo" && <span className="text-warn">Caso nuevo</span>}
                    {r.state === "duplicada" && <span>Ya cargada</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <p className="text-[13px] text-muted">
            Horas = horas + minutos ÷ 60, sin redondear. Un caso nuevo queda en &quot;Casos por asignar&quot; y no se cobra hasta definir su cliente y modalidad. Se cobran todos los registros.
          </p>
          <div className="flex flex-wrap justify-end gap-2.5">
            <button type="reset" className={btnSecondary} onClick={() => setFileName("")}>
              Cancelar
            </button>
            <button formAction={confirmAction} className={btnPrimary} disabled={confirming || preview.counts.nuevas === 0}>
              {confirming ? "Cargando…" : `Confirmar y cargar ${preview.counts.nuevas} registros`}
            </button>
          </div>
        </section>
      )}
    </form>
  );
}
