import { cookies } from "next/headers";
import { Suspense } from "react";
import { COOKIE_TOKEN, oauthActivo } from "@/lib/oauth";
import Escaner from "./escaner";

const ERRORES_OAUTH: Record<string, string> = {
  rechazado: "Supabase no confirmó la conexión. Probá conectar otra vez.",
  token: "Supabase no entregó el acceso. Probá conectar otra vez o usá las claves manualmente.",
};

// Lee la cookie de sesión y el resultado del OAuth: depende del request, va dentro de <Suspense>.
async function Panel({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const { oauth } = await searchParams;
  const conectado = oauthActivo() && (await cookies()).has(COOKIE_TOKEN);
  return <Escaner oauth={oauthActivo()} conectado={conectado} errorOAuth={ERRORES_OAUTH[String(oauth)] ?? ""} />;
}

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <main className="mx-auto w-full max-w-5xl px-5 py-8 sm:px-8 sm:py-12">
      <header className="flex items-baseline justify-between gap-4 border-b border-linea pb-4">
        <p className="ancho font-mono text-lg font-bold tracking-tight">
          <span aria-hidden>🧪</span> colador
        </p>
        <p className="font-mono text-xs text-apagado">RLS bajo ataque</p>
      </header>
      <h1 className="mt-10 max-w-3xl text-3xl leading-tight font-semibold text-balance sm:text-5xl sm:leading-[1.05]">
        El Advisor te dice si la puerta tiene cerradura. Colador prueba con la llave de otro.
      </h1>
      <p className="mt-4 max-w-2xl text-apagado sm:text-lg">
        Pegá las claves de tu proyecto de Supabase. Colador crea a Beto, un usuario de prueba, y trata de leer y editar lo que no es suyo. Ves en vivo qué se filtra.
      </p>
      <Suspense fallback={<div className="mt-10 h-72 rounded-lg border border-linea bg-panel" />}>
        <Panel searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
