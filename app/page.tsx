import { cookies } from "next/headers";
import { Suspense } from "react";
import { COOKIE_TOKEN, oauthActivo } from "@/lib/oauth";
import Escaner from "./escaner";
import { Logo } from "./logo";

const PRUEBAS = [
  [
    "A1",
    "Un desconocido lee",
    "Sin iniciar sesión, con la clave pública que viaja en tu frontend.",
  ],
  [
    "A2",
    "Beto lee datos de otros",
    "Logueado como un usuario cualquiera, busca filas que no son suyas.",
  ],
  [
    "A3",
    "Beto edita datos de otros",
    "Intenta escribir una fila ajena, reescribiendo el mismo valor.",
  ],
  [
    "A4",
    "Beto se sube de rango",
    "Prueba cambiarse is_admin, role, plan o credits en su propia fila.",
  ],
];

const ERRORES_OAUTH: Record<string, string> = {
  rechazado: "Supabase no confirmó la conexión. Probá conectar otra vez.",
  token:
    "Supabase no entregó el acceso. Probá conectar otra vez o usá las claves manualmente.",
};

// Lee la cookie de sesión y el resultado del OAuth: depende del request, va dentro de <Suspense>.
async function Panel({
  searchParams,
}: {
  searchParams: PageProps<"/">["searchParams"];
}) {
  const { oauth } = await searchParams;
  const conectado = oauthActivo() && (await cookies()).has(COOKIE_TOKEN);
  return (
    <Escaner
      oauth={oauthActivo()}
      conectado={conectado}
      errorOAuth={ERRORES_OAUTH[String(oauth)] ?? ""}
    />
  );
}

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <main className="mx-auto w-full max-w-5xl px-5 py-8 sm:px-8 sm:py-12">
      <header className="flex items-center justify-between gap-4 border-b border-linea pb-4">
        <p className="ancho flex items-center gap-2.5 font-mono text-lg font-bold tracking-tight">
          <Logo size={30} /> Colador
        </p>
        <a
          href="https://github.com/WalToledo/colador"
          className="text-sm text-apagado underline-offset-4 hover:text-texto hover:underline"
        >
          Código en GitHub
        </a>
      </header>
      <h1 className="mt-10 max-w-3xl text-3xl leading-tight font-semibold text-balance sm:text-5xl sm:leading-[1.05]">
        El Advisor te dice si la puerta tiene cerradura. Colador prueba con la
        llave de otro.
      </h1>
      <p className="mt-4 max-w-2xl text-apagado sm:text-lg">
        Pegá las claves de tu proyecto de Supabase. Colador crea a Beto, un
        usuario de prueba, y trata de leer y editar lo que no es suyo. Ves en
        vivo qué se filtra.
      </p>
      <ul className="mt-8 grid gap-x-6 gap-y-4 sm:grid-cols-2">
        {PRUEBAS.map(([codigo, nombre, texto]) => (
          <li key={codigo} className="flex gap-3">
            <span className="mt-0.5 shrink-0 font-mono text-xs text-gris">
              {codigo}
            </span>
            <span className="text-sm leading-snug">
              <span className="font-semibold">{nombre}.</span>{" "}
              <span className="text-apagado">{texto}</span>
            </span>
          </li>
        ))}
      </ul>
      <Suspense
        fallback={
          <div className="mt-10 h-72 rounded-lg border border-linea bg-panel" />
        }
      >
        <Panel searchParams={searchParams} />
      </Suspense>
      <footer className="mt-20 flex flex-col gap-2 border-t border-linea pt-6 text-sm text-apagado sm:flex-row sm:justify-between">
        <p>
          Si la IA te escribe las políticas, alguien tiene que atacarlas para
          verificarlas.
        </p>
        <p>Supabase Auth, Postgres + RLS y Realtime.</p>
      </footer>
    </main>
  );
}
