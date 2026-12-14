"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Panel" },
  { href: "/subir", label: "Subir reportes" },
  { href: "/casos", label: "Casos por asignar" },
  { href: "/registros", label: "Registros de tiempo" },
  { href: "/clientes", label: "Clientes" },
  { href: "/proformas", label: "Proformas" },
  { href: "/gastos", label: "Gastos y cargos manuales" },
  { href: "/reportes", label: "Reportes" },
];

export function NavLinks({ pendingCases }: { pendingCases: number }) {
  const path = usePathname();
  return (
    <>
      {LINKS.map((l) => {
        const active = l.href === "/" ? path === "/" : path.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`flex items-center justify-between min-h-11 px-3.5 rounded-lg text-sm ${active ? "bg-brand text-white font-semibold" : "text-slate-300 hover:bg-slate-800 hover:text-white"}`}
          >
            {l.label}
            {l.href === "/casos" && pendingCases > 0 && <span className="rounded-full bg-amber-400 text-nav text-xs font-bold px-2 py-0.5">{pendingCases}</span>}
          </Link>
        );
      })}
    </>
  );
}
