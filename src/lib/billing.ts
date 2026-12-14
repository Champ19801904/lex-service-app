/** Reglas de cobro. Todo el tiempo se maneja en minutos y se convierte a horas sin redondear. */

export const TAX_RATE = 0.12;

export type BillingMode = "hora" | "bolsa_mensual" | "bolsa_compartida";

export type CaseConfig = {
  id: string;
  name: string;
  mode: BillingMode;
  rate: number; // tarifa por hora (también para el excedente)
  monthlyFee?: number | null; // fee fijo de la bolsa del caso
  bagHours?: number | null; // horas incluidas en la bolsa del caso
  bagId?: string | null; // bolsa compartida del cliente
};

export type SharedBag = {
  id: string;
  name: string;
  monthlyFee: number;
  bagHours: number;
  rate: number; // tarifa del excedente
};

export type BillingLine = {
  kind: "horas" | "fee" | "excedente" | "manual";
  caseId?: string;
  bagId?: string;
  description: string;
  hours?: number;
  rate?: number;
  amount: number;
};

export type BagUsage = {
  label: string;
  usedHours: number;
  bagHours: number;
  overHours: number;
  percent: number;
};

export function minutesToHours(minutes: number): number {
  return minutes / 60;
}

export function money(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function formatHours(hours: number, digits = 2): string {
  return hours.toFixed(digits);
}

export function formatMoney(amount: number, currency: "GTQ" | "USD"): string {
  const symbol = currency === "GTQ" ? "Q" : "$";
  return `${symbol} ${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/**
 * Calcula las líneas a cobrar de un cliente en un mes.
 * minutesByCase: minutos cobrables del mes por caso.
 * Las bolsas no son acumulables: el fee se cobra completo aunque se usen menos horas
 * y el excedente se cobra a la misma tarifa.
 */
export function computeBilling(
  cases: CaseConfig[],
  minutesByCase: Record<string, number>,
  bags: SharedBag[] = [],
  manual: { description: string; amount: number }[] = [],
): { lines: BillingLine[]; usage: BagUsage[]; subtotal: number } {
  const lines: BillingLine[] = [];
  const usage: BagUsage[] = [];

  for (const c of cases) {
    const hours = minutesToHours(minutesByCase[c.id] ?? 0);
    if (c.mode === "hora") {
      if (hours > 0) {
        lines.push({ kind: "horas", caseId: c.id, description: `${c.name}: ${formatHours(hours)} h`, hours, rate: c.rate, amount: money(hours * c.rate) });
      }
    } else if (c.mode === "bolsa_mensual") {
      const bagHours = c.bagHours ?? 0;
      lines.push({ kind: "fee", caseId: c.id, description: `${c.name}: fee mensual bolsa (${bagHours} h)`, amount: money(c.monthlyFee ?? 0) });
      const over = Math.max(0, hours - bagHours);
      if (over > 0) {
        lines.push({ kind: "excedente", caseId: c.id, description: `${c.name}: excedente ${formatHours(over)} h`, hours: over, rate: c.rate, amount: money(over * c.rate) });
      }
      usage.push({ label: c.name, usedHours: hours, bagHours, overHours: over, percent: bagHours ? hours / bagHours : 0 });
    }
  }

  for (const bag of bags) {
    const members = cases.filter((c) => c.mode === "bolsa_compartida" && c.bagId === bag.id);
    const hours = members.reduce((s, c) => s + minutesToHours(minutesByCase[c.id] ?? 0), 0);
    lines.push({ kind: "fee", bagId: bag.id, description: `${bag.name}: fee mensual bolsa (${bag.bagHours} h)`, amount: money(bag.monthlyFee) });
    const over = Math.max(0, hours - bag.bagHours);
    if (over > 0) {
      lines.push({ kind: "excedente", bagId: bag.id, description: `${bag.name}: excedente ${formatHours(over)} h`, hours: over, rate: bag.rate, amount: money(over * bag.rate) });
    }
    usage.push({ label: bag.name, usedHours: hours, bagHours: bag.bagHours, overHours: over, percent: bag.bagHours ? hours / bag.bagHours : 0 });
  }

  for (const m of manual) lines.push({ kind: "manual", description: m.description, amount: money(m.amount) });

  const subtotal = money(lines.reduce((s, l) => s + l.amount, 0));
  return { lines, usage, subtotal };
}

export function computeTotals(subtotal: number, includeTax: boolean) {
  const tax = includeTax ? money(subtotal * TAX_RATE) : 0;
  return { subtotal, tax, total: money(subtotal + tax) };
}
