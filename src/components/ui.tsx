import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { STATUS_LABEL } from "@/lib/types";

export const btn = "inline-flex items-center justify-center min-h-11 px-4 rounded-lg text-sm font-semibold cursor-pointer disabled:opacity-50";
export const btnPrimary = `${btn} bg-brand text-white hover:bg-brand-dark`;
export const btnSecondary = `${btn} border border-slate-300 bg-white text-ink hover:bg-slate-50`;
export const btnDanger = `${btn} border border-red-300 bg-white text-red-800 hover:bg-red-50`;
export const input = "min-h-11 w-full px-3 rounded-lg border border-slate-300 bg-white text-sm text-ink";
export const label = "flex flex-col gap-1.5 text-[13px] font-medium text-muted";

export function PageHeader({ title, subtitle, actions, crumb }: { title: string; subtitle?: ReactNode; actions?: ReactNode; crumb?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        {crumb && <p className="text-[13px] text-muted mb-1">{crumb}</p>}
        <h1 className="font-display text-3xl font-bold">{title}</h1>
        {subtitle && <p className="mt-1.5 text-[15px] text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2.5 no-print">{actions}</div>}
    </div>
  );
}

export function Card({ title, children, actions, className = "" }: { title?: string; children: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <section className={`bg-white border border-line rounded-xl p-5 flex flex-col gap-3 ${className}`}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="text-[17px] font-semibold">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, hint, tone = "default" }: { label: string; value: ReactNode; hint?: ReactNode; tone?: "default" | "warn" }) {
  const warn = tone === "warn";
  return (
    <div className={`rounded-xl p-5 border ${warn ? "bg-warn-soft border-amber-300 text-warn" : "bg-white border-line"}`}>
      <div className={`text-[13px] ${warn ? "" : "text-muted"}`}>{label}</div>
      <div className="font-display text-3xl font-bold mt-1.5">{value}</div>
      {hint && <div className={`text-[13px] mt-1 ${warn ? "" : "text-muted"}`}>{hint}</div>}
    </div>
  );
}

const STATUS_TONE: Record<string, string> = {
  pendiente: "bg-slate-100 text-slate-700",
  borrador: "bg-slate-100 text-slate-700",
  en_proforma: "bg-blue-50 text-blue-800",
  enviada: "bg-blue-50 text-blue-800",
  aprobado: "bg-brand-soft text-brand-dark",
  aprobada: "bg-brand-soft text-brand-dark",
  facturado: "bg-emerald-50 text-emerald-800",
  facturada: "bg-emerald-50 text-emerald-800",
  no_cobrable: "bg-slate-100 text-slate-500 line-through",
  anulada: "bg-red-50 text-red-800",
};

export function StatusBadge({ status }: { status: string }) {
  return <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_TONE[status] ?? "bg-slate-100"}`}>{STATUS_LABEL[status] ?? status}</span>;
}

export function Table({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-separate border-spacing-0 text-sm [&_th]:bg-slate-50 [&_th]:text-xs [&_th]:font-semibold [&_th]:text-muted [&_th]:text-left [&_th]:px-3.5 [&_th]:py-3 [&_th]:border-b [&_th]:border-line [&_td]:px-3.5 [&_td]:py-3 [&_td]:border-b [&_td]:border-line [&_td]:align-top [&_tfoot_td]:font-bold [&_tfoot_td]:border-b-0">
        {children}
      </table>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted py-6 text-center">{children}</p>;
}

export function Notice({ tone = "info", children }: { tone?: "info" | "warn" | "error" | "ok"; children: ReactNode }) {
  const cls = { info: "bg-slate-50 border-line text-ink", warn: "bg-warn-soft border-amber-300 text-warn", error: "bg-red-50 border-red-300 text-red-900", ok: "bg-brand-soft border-teal-300 text-brand-dark" }[tone];
  return <div className={`rounded-xl border px-5 py-4 text-sm ${cls}`}>{children}</div>;
}

export function MonthPicker({ months, value, labelFor, extra }: { months: string[]; value: string; labelFor: (m: string) => string; extra?: Record<string, string> }) {
  return (
    <form method="get" className="flex items-end gap-2">
      {extra && Object.entries(extra).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <label className={label}>
        Mes
        <select name="mes" defaultValue={value} className={input}>
          {months.map((m) => (
            <option key={m} value={m}>
              {labelFor(m)}
            </option>
          ))}
        </select>
      </label>
      <button className={btnSecondary}>Ver</button>
    </form>
  );
}

export function LinkButton(props: ComponentProps<typeof Link> & { variant?: "primary" | "secondary" }) {
  const { variant = "primary", className = "", ...rest } = props;
  return <Link {...rest} className={`${variant === "primary" ? btnPrimary : btnSecondary} ${className}`} />;
}
