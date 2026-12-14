import { describe, expect, it } from "vitest";
import { computeBilling, computeTotals } from "@/lib/billing";

describe("computeBilling", () => {
  it("cobra por hora sin redondear (1h33 = 1.55 h)", () => {
    const r = computeBilling([{ id: "a", name: "A", mode: "hora", rate: 100 }], { a: 93 });
    expect(r.lines[0].hours).toBeCloseTo(1.55, 10);
    expect(r.subtotal).toBe(155);
  });

  it("bolsa mensual: fee fijo aunque se use menos", () => {
    const r = computeBilling([{ id: "a", name: "A", mode: "bolsa_mensual", rate: 150, monthlyFee: 900, bagHours: 6 }], { a: 60 });
    expect(r.subtotal).toBe(900);
    expect(r.usage[0].overHours).toBe(0);
  });

  it("bolsa mensual: excedente a la misma tarifa (Avianca 7h04 sobre 6 h)", () => {
    const r = computeBilling([{ id: "a", name: "Avianca", mode: "bolsa_mensual", rate: 150, monthlyFee: 900, bagHours: 6 }], { a: 424 });
    expect(r.lines.map((l) => l.amount)).toEqual([900, 160]);
    expect(computeTotals(r.subtotal, true)).toEqual({ subtotal: 1060, tax: 127.2, total: 1187.2 });
  });

  it("bolsa compartida suma varios casos", () => {
    const r = computeBilling(
      [
        { id: "a", name: "A", mode: "bolsa_compartida", rate: 0, bagId: "b" },
        { id: "c", name: "C", mode: "bolsa_compartida", rate: 0, bagId: "b" },
      ],
      { a: 300, c: 420 },
      [{ id: "b", name: "Bolsa", monthlyFee: 1000, bagHours: 10, rate: 120 }],
    );
    expect(r.usage[0].usedHours).toBe(12);
    expect(r.subtotal).toBe(1240);
  });

  it("sin impuesto cuando el cliente no lo lleva", () => {
    expect(computeTotals(500, false)).toEqual({ subtotal: 500, tax: 0, total: 500 });
  });

  it("incluye gastos manuales", () => {
    const r = computeBilling([], {}, [], [{ description: "Certificación", amount: 350 }]);
    expect(r.subtotal).toBe(350);
  });
});
