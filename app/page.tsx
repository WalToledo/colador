import Escaner from "./escaner";

export default function Home() {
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
      <Escaner />
    </main>
  );
}
