"use client";

import { useIdioma, type Idioma } from "@/lib/i18n";
import { Logo } from "./logo";

const IDIOMAS: [Idioma, string, string][] = [
  ["en", "🇺🇸", "EN"],
  ["es", "🇦🇷", "ES"],
];

export function Encabezado() {
  const { t, idioma, cambiar } = useIdioma();
  return (
    <header className="flex items-center justify-between gap-4 border-b border-linea pb-4">
      <p className="ancho flex items-center gap-2.5 font-mono text-lg font-bold tracking-tight">
        <Logo size={30} /> Colador
      </p>
      <div className="flex items-center gap-4">
        <a
          href="https://github.com/WalToledo/colador"
          className="hidden text-sm text-apagado underline-offset-4 hover:text-texto hover:underline sm:inline"
        >
          {t.codigo}
        </a>
        <div
          role="group"
          aria-label="Language"
          className="flex rounded-md border border-linea p-0.5"
        >
          {IDIOMAS.map(([i, bandera, nombre]) => (
            <button
              key={i}
              type="button"
              onClick={() => cambiar(i)}
              aria-pressed={idioma === i}
              className={`pulsable rounded px-2.5 py-1 font-mono text-xs ${idioma === i ? "bg-texto text-fondo" : "text-apagado hover:text-texto"}`}
            >
              <span aria-hidden>{bandera}</span> {nombre}
            </button>
          ))}
        </div>
      </div>
    </header>
  );
}

export function Hero() {
  const { t } = useIdioma();
  return (
    <>
      <h1 className="mt-10 max-w-3xl text-3xl leading-tight font-semibold text-balance sm:text-5xl sm:leading-[1.05]">
        {t.titular}
      </h1>
      <p className="mt-4 max-w-2xl text-apagado sm:text-lg">{t.bajada}</p>
      <ul className="mt-8 grid gap-x-6 gap-y-4 sm:grid-cols-2">
        {t.pruebas.map(([codigo, nombre, texto]) => (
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
    </>
  );
}

export function Pie() {
  const { t } = useIdioma();
  return (
    <footer className="mt-20 flex flex-col gap-2 border-t border-linea pt-6 text-sm text-apagado sm:flex-row sm:justify-between">
      <p>{t.pie}</p>
      <p>{t.pieFeatures}</p>
    </footer>
  );
}
