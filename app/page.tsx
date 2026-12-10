import { cookies } from "next/headers";
import { Suspense } from "react";
import { ProveedorIdioma } from "@/lib/i18n";
import { COOKIE_TOKEN, oauthActivo } from "@/lib/oauth";
import Escaner from "./escaner";
import { Encabezado, Hero, Pie } from "./portada";

// Lee la cookie de sesión y el resultado del OAuth: depende del request, va dentro de <Suspense>.
async function Panel({
  searchParams,
}: {
  searchParams: PageProps<"/">["searchParams"];
}) {
  const { oauth } = await searchParams;
  const conectado = oauthActivo() && (await cookies()).has(COOKIE_TOKEN);
  const errorOAuth = oauth === "rechazado" || oauth === "token" ? oauth : "";
  return (
    <Escaner
      oauth={oauthActivo()}
      conectado={conectado}
      errorOAuth={errorOAuth}
    />
  );
}

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <ProveedorIdioma>
      <main className="mx-auto w-full max-w-5xl px-5 py-8 sm:px-8 sm:py-12">
        <Encabezado />
        <Hero />
        <Suspense
          fallback={
            <div className="mt-10 h-72 rounded-lg border border-linea bg-panel" />
          }
        >
          <Panel searchParams={searchParams} />
        </Suspense>
        <Pie />
      </main>
    </ProveedorIdioma>
  );
}
