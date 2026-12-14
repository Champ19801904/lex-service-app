"use client";

import { btnSecondary } from "@/components/ui";

export function PrintButton() {
  return (
    <button type="button" className={btnSecondary} onClick={() => window.print()}>
      Imprimir o guardar PDF
    </button>
  );
}
