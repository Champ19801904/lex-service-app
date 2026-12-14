import Link from "next/link";
import { NavLinks } from "@/components/nav";
import { requireUser } from "@/lib/queries";
import { signOut } from "@/app/login/actions";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { supabase, profile } = await requireUser();
  const { count } = await supabase.from("cases").select("id", { count: "exact", head: true }).is("client_id", null);

  return (
    <div className="min-h-screen flex flex-wrap">
      <nav aria-label="Menú principal" className="no-print flex-[1_1_240px] max-w-[260px] bg-nav px-4 py-6 flex flex-col gap-1">
        <Link href="/" className="font-display text-xl font-bold text-white px-3.5 pb-5">
          Lex Service
        </Link>
        <NavLinks pendingCases={count ?? 0} />
        <div className="mt-auto pt-4 border-t border-slate-700 px-3.5 flex flex-col gap-2 text-[13px] text-slate-300">
          <Link href="/cuenta" className="hover:text-white">
            {profile.full_name} · {profile.role === "admin" ? "Administrador" : "Equipo"}
          </Link>
          <form action={signOut}>
            <button className="min-h-11 text-left hover:text-white cursor-pointer">Cerrar sesión</button>
          </form>
        </div>
      </nav>
      <main className="flex-[999_1_560px] min-w-0 px-5 sm:px-10 py-8 flex flex-col gap-6">{children}</main>
    </div>
  );
}
