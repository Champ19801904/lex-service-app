import { LoginForm } from "./form";
import { HashSession } from "./hash-session";
import { ResetForm } from "./reset-form";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error } = await searchParams;
  return (
    <main className="min-h-screen grid place-items-center p-6 bg-nav">
      <div className="w-full max-w-sm bg-white rounded-2xl p-8 flex flex-col gap-6">
        <div>
          <h1 className="font-display text-2xl font-bold">Lex Service</h1>
          <p className="text-sm text-muted mt-1">Facturación y cargos a clientes. Acceso solo para el equipo.</p>
        </div>
        {error === "sin-perfil" && <p className="text-sm text-red-800">Tu usuario no tiene acceso. Pide al administrador que te invite.</p>}
        {error === "permisos" && <p className="text-sm text-red-800">La base de datos no está dando permisos a la app. Avisa al administrador.</p>}
        {error === "enlace" && <p className="text-sm text-red-800">El enlace ya no es válido. Pide uno nuevo al administrador.</p>}
        <HashSession />
        <LoginForm />
        <ResetForm />
      </div>
    </main>
  );
}
